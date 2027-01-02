# ADR 0007 - Déploiement Docker multi-target, compose base/prod, healthcheck, compatible Coolify/Dokploy

## Contexte

MidasERP doit être déployable aussi bien sur un registre central (VPS + Traefik) que sur des conteneurs clients isolés. Les décisions doivent être compatibles avec les platforms d'hébergement auto-hébergé Coolify et Dokploy.

## Décisions

### 1. Architecture multi-target (Docker Compose)

- **Fichiers** : `docker-compose.base.yml` (services communs, registre, base) et `docker-compose.prod.yml` (overrides spécifique au client).
- **Variables d'env** : `docker-compose.override.local` pour les réglages locaux, aucune variable dure dans les fichiers compose (tout via `.env`).
- **Volumes** :
  - `uploads_data` → `public/uploads`
  - `wasm_modules_data` → `/app/wasm-modules` (non servi en statique)
- **Services** :
  - `db` (Postgres) partagé en base (registre) ou provisionné par client.
  - `migrate` (Drizzle) s'exécute une fois puis s'arrête.
  - `cron` (traduction vitrine) tous les 3h.
  - `app` (Next.js en mode `output: standalone`) attend le succès des migrations.

### 2. Healthchecks

- **Postgres** : `pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}`
- **Next.js app** : `curl -f http://localhost:3000/api/health || exit 1` (route légère sans auth).
- **Redis** (si utilisé) : `redis-cli ping`
- Les healthchecks sont définis dans chaque `service:` du compose, avec un intervalle raisonnable (30s) et un timeout (10s). Échec non bloquant au démarrage mais signalé dans les logs.

### 3. Compatibility Coolify / Dokploy

- Utilisation exclusive de **Docker Compose V2** syntax (pas de `docker-compose` v1 specificities).
- Pas de dépendance aux features propriétaires (pas de healthchecks avancés, pas de `depends_on` avec `condition: service_healthy` qui bloque le démarrage ; on utilise `start_period` et `retries`).
- Les secrets optionnels (Brevo, Stripe, DeepL) sont lus via `${VAR:-}` dans les fichiers env ; si absents, dégradation silencieuse (pas d'erreur au démarrage).
- Les endpoints API publics (`/api/public/*`) et les routes proxy vers le registre (`/api/parametres-api/*`, `/api/support/*`) sont conservés tels quels ; les variables `REGISTRE_URL` et `CLIENT_ID` sont lues conditionnellement.
- Les en-têtes de sécurité dans `next.config.ts` conservent `X-Frame-Options: DENY` partout sauf `/widget` ; la caméra n'est autorisée que sur `/billets/scan`.

### 4. Bonnes pratiques

- `docker compose up --build` pour le premier lancement.
- `docker compose down -v` avant une mise à jour majeure.
- Mise à jour des schémas Drizzle : `npm run db:generate` → vérifier le SQL → `npm run db:migrate`.
- Aucun secret sensible dans les fichiers compose : tout vient du fichier `.env` monté par la plateforme (Coolify/Dokploy).

## Non-décisions (à venir)

- Authentification OIDC avec Coolify (à étudier si besoin).
- Support Kubernetes (hors scope actuel).
- Répartition de charge externe (Traefik gère le routing interne).

---

_ADR créé le 2026-12-28. Version courte conforme à la charte ADR du projet._
