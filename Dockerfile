FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
# Clé de projet OpenReplay (analyse UX) : publique par nature (embarquée
# dans le bundle client), absente par défaut (fonctionnalité désactivée
# tant qu'aucun projet n'est provisionné, voir infra/openreplay/README.md).
ARG NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY=""
ARG NEXT_PUBLIC_OPENREPLAY_INGEST_POINT=""
ENV NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY=$NEXT_PUBLIC_OPENREPLAY_PROJECT_KEY
ENV NEXT_PUBLIC_OPENREPLAY_INGEST_POINT=$NEXT_PUBLIC_OPENREPLAY_INGEST_POINT
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Observabilité (voir README "Observabilité") : les variables NEXT_PUBLIC_*
# sont figées dans le bundle client au moment du build, pas lisibles au
# démarrage du conteneur. Propres au client (DSN GlitchTip), donc passées
# en argument de build, pas en variable d'environnement comme le reste de
# la configuration serveur ci-dessus.
ARG NEXT_PUBLIC_SENTRY_DSN
ARG NEXT_PUBLIC_SENTRY_RELEASE
ARG NEXT_PUBLIC_SENTRY_ENVIRONMENT
ARG NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE
ENV NEXT_PUBLIC_SENTRY_DSN=${NEXT_PUBLIC_SENTRY_DSN} \
    NEXT_PUBLIC_SENTRY_RELEASE=${NEXT_PUBLIC_SENTRY_RELEASE} \
    NEXT_PUBLIC_SENTRY_ENVIRONMENT=${NEXT_PUBLIC_SENTRY_ENVIRONMENT} \
    NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE=${NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE}
RUN npm run build

FROM node:22-alpine AS migrator
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY drizzle.config.ts ./
COPY drizzle ./drizzle
COPY scripts/appliquer-migrations-autocommit.ts ./scripts/appliquer-migrations-autocommit.ts
# tsx est installé via npm ci (devDependencies) dans le stage deps copié ci-dessus.
CMD ["npx", "--no-install", "tsx", "scripts/appliquer-migrations-autocommit.ts"]

FROM node:22-alpine AS cron
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY src ./src
# crond (busybox, déjà présent sur Alpine) plutôt qu'une boucle sleep :
# exécution à heure fixe. Sans DEEPL_API_KEY ni VITRINE_LANGUES_CIBLES, le
# script de traduction ne fait rien et ressort aussitôt ; la purge
# d'hygiène serveur (exports temporaires, fichiers orphelins, logs
# expirés) tourne chaque dimanche nuit, hebdomadaire par nature (voir
# src/scripts/purger-donnees-temporaires.ts).
RUN { \
  echo "0 3 * * * cd /app && npx tsx src/scripts/traduire-vitrine.ts >> /proc/1/fd/1 2>> /proc/1/fd/2"; \
  echo "15 3 * * * cd /app && npx tsx src/scripts/traduire-interface.ts >> /proc/1/fd/1 2>> /proc/1/fd/2"; \
  echo "0 4 * * 0 cd /app && npx tsx src/scripts/purger-donnees-temporaires.ts >> /proc/1/fd/1 2>> /proc/1/fd/2"; \
  echo "0 * * * * cd /app && npx tsx src/scripts/verifier-relances-prospection.ts >> /proc/1/fd/1 2>> /proc/1/fd/2"; \
  echo "* * * * * cd /app && npx tsx src/scripts/dispatcher-webhooks.ts >> /proc/1/fd/1 2>> /proc/1/fd/2"; \
  echo "0 5 * * * cd /app && npx tsx src/scripts/renouveler-abonnements.ts >> /proc/1/fd/1 2>> /proc/1/fd/2"; \
  echo "30 5 * * * cd /app && npx tsx src/scripts/fermer-tickets-sav-expirer.ts >> /proc/1/fd/1 2>> /proc/1/fd/2"; \
  echo "0 0 1 * * cd /app && npx tsx src/scripts/reset-quotas-sav.ts >> /proc/1/fd/1 2>> /proc/1/fd/2"; \
  echo "30 6 * * * cd /app && npx tsx src/scripts/relancer-rappels.ts >> /proc/1/fd/1 2>> /proc/1/fd/2"; \
  } > /etc/crontabs/root
CMD ["crond", "-f", "-l", "2"]

FROM node:22-alpine AS sauvegarde
WORKDIR /app
# postgresql17-client : même version majeure que l'image postgres:17-alpine
# du service "db" (docker-compose.yml), pg_dump doit matcher la version du
# serveur. age : chiffrement par clé publique (voir scripts/sauvegarde-chiffree.sh).
# aws-cli : envoi vers tout stockage objet compatible S3 (--endpoint-url).
RUN apk add --no-cache postgresql17-client age aws-cli
COPY scripts/sauvegarde-chiffree.sh /app/sauvegarde-chiffree.sh
RUN chmod +x /app/sauvegarde-chiffree.sh \
  && echo "0 2 * * * /app/sauvegarde-chiffree.sh >> /proc/1/fd/1 2>> /proc/1/fd/2" \
  > /etc/crontabs/root
CMD ["crond", "-f", "-l", "2"]

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Copilote IA (src/lib/ia/mcp-client.ts) : lance le serveur MCP d'outils
# métiers (src/scripts/mcp-serveur-metier.ts) via tsx, en sous-processus,
# à l'exécution. Ni ce script ni ses dépendances ne sont tracés par le
# bundler Next.js (standalone), il faut donc les fournir explicitement :
# le node_modules complet (tsx, @modelcontextprotocol/sdk, drizzle-orm,
# postgres, zod...) et le dossier src (imports relatifs uniquement dans
# ce sous-arbre, voir commentaire dans requetes.ts).
COPY --from=deps --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/src ./src
COPY --from=builder --chown=nextjs:nodejs /app/tsconfig.json ./tsconfig.json
# Dossiers montés en volume en production (photos des pages publiques, GED,
# pièces jointes du chatter) : doivent exister et appartenir à
# l'utilisateur non root pour que chaque volume hérite des bonnes
# permissions à sa création.
RUN mkdir -p public/uploads stockage/documents stockage/chatter wasm-modules \
  && chown -R nextjs:nodejs public/uploads stockage wasm-modules
USER nextjs

EXPOSE 3000
CMD ["node", "server.js"]
