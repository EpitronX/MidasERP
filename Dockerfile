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
# Relances de prospection (D5) : toutes les heures, plutôt que chaque
# nuit, pour prévenir rapidement d'une relance bloquée en zone de
# pilotage plutôt que de la découvrir le lendemain.
RUN { \
  echo "0 3 * * * cd /app && npx tsx src/scripts/traduire-vitrine.ts >> /proc/1/fd/1 2>> /proc/1/fd/2"; \
  echo "0 * * * * cd /app && npx tsx src/scripts/verifier-relances-prospection.ts >> /proc/1/fd/1 2>> /proc/1/fd/2"; \
  } > /etc/crontabs/root
CMD ["crond", "-f", "-l", "2"]

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Dossier des fichiers uploadés (photos des pages publiques), monté en
# volume en production : doit exister et appartenir à l'utilisateur non
# root pour que le volume hérite des bonnes permissions à sa création.
RUN mkdir -p public/uploads && chown nextjs:nodejs public/uploads
USER nextjs

EXPOSE 3000
CMD ["node", "server.js"]
