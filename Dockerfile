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

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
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
# Dossier des fichiers uploadés (photos des pages publiques), monté en
# volume en production : doit exister et appartenir à l'utilisateur non
# root pour que le volume hérite des bonnes permissions à sa création.
RUN mkdir -p public/uploads && chown nextjs:nodejs public/uploads
USER nextjs

EXPOSE 3000
CMD ["node", "server.js"]
