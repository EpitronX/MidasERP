FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS migrator
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY drizzle.config.ts ./
COPY drizzle ./drizzle
CMD ["npx", "drizzle-kit", "migrate"]

FROM node:22-alpine AS cron
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY src ./src
# crond (busybox, déjà présent sur Alpine) plutôt qu'une boucle sleep :
# exécution à heure fixe, chaque nuit. Sans DEEPL_API_KEY ni
# VITRINE_LANGUES_CIBLES, le script ne fait rien et ressort aussitôt.
RUN echo "0 3 * * * cd /app && npx tsx src/scripts/traduire-vitrine.ts >> /proc/1/fd/1 2>> /proc/1/fd/2" \
  > /etc/crontabs/root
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
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Dossiers montés en volume en production (photos des pages publiques, GED,
# pièces jointes du chatter) : doivent exister et appartenir à
# l'utilisateur non root pour que chaque volume hérite des bonnes
# permissions à sa création.
RUN mkdir -p public/uploads stockage/documents stockage/chatter \
  && chown -R nextjs:nodejs public/uploads stockage
USER nextjs

EXPOSE 3000
CMD ["node", "server.js"]
