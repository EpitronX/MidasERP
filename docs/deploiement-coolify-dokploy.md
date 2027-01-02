# Phase 1 - Déploiement Coolify/Dokploy

## Vue d'ensemble

Ce document décrit la configuration Docker multi-target et les contraintes de déploiement zéro-downtime compatibles avec **Coolify** ou **Dokploy**.

---

## 1. Docker Multi-Target

Le fichier `Dockerfile` utilise une stratégie multi-stage optimisée pour les déploiements côté client :

```dockerfile
# ── Étapes disponibles ──────────────────────────────────────────────────────
# deps       → Installation des dépendances CI
# builder    → Build de l'application Next.js
# migrator   → Application des migrations de base de données
# cron       → Cron daemon (traduction vitrine à 3h)
# runner     → Image standalone (production)
```

### Build target recommandé pour Coolify/Dokploy

```dockerfile
FROM node:22-alpine AS builder

# Installation des dépendances
COPY package*.json ./
RUN npm ci --only=production

# Build de l'application
COPY . .
RUN npm run build

# ── Étape finale standalone ────────────────────────────────────────────────
FROM node:22-alpine AS runner

WORKDIR /app

# Copie des fichiers de production
COPY --from=builder /app .

# Ports
EXPOSE 3000

# Healthcheck obligatoire
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget -q -O http://localhost:3000/api/health || exit 1

# Démarrage
CMD ["node", "server.js"]
```

---

## 2. Docker Compose Base (`docker-compose.yml`)

Configuration minimale pour un déploiement local de développement :

```yaml
version: "3.8"

services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: midaserp
    volumes:
      - db_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  app:
    build:
      context: .
      target: standalone # ou builder pour dev
    environment:
      DATABASE_URL: postgres://postgres:postgres@db:5432/midaserp
      NODE_ENV: production
    ports:
      - "3000:3000"
    depends_on:
      db:
        condition: service_healthy
    volumes:
      - ./public/uploads:/app/public/uploads

volumes:
  db_data:
```

---

## 3. Docker Compose Production (`docker-compose.prod.yml`)

Configuration production avec **compatibility zero-downtime** :

```yaml
version: "3.8"

services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-midas}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB:-midaserp}
    volumes:
      - db_data:/var/lib/postgresql/data
      - ./drizzle:/app/drizzle
    restart: always
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 30s

  migrate:
    build:
      context: .
      target: migrator
    environment:
      DATABASE_URL: ${DATABASE_URL}
    depends_on:
      db:
        condition: service_healthy
    command: ["npm", "run", "db:migrate"]
    restart: "no"

  app:
    build:
      context: .
      target: runner
      dockerfile: Dockerfile
    environment:
      DATABASE_URL: ${DATABASE_URL}
      NODE_ENV: production
      REGISTRE_URL: ${REGISTRE_URL:-}
      CLIENT_ID: ${CLIENT_ID:-}
      # Secrets API (optionnels)
      BREVO_QUOTA_CLE_INTERNE: ${BREVO_QUOTA_CLE_INTERNE:-}
      API_PUBLIQUE_CLE_PUBLIQUE: ${API_PUBLIQUE_CLE_PUBLIQUE:-}
    ports:
      - "3000:3000"
    depends_on:
      db:
        condition: service_healthy
    volumes:
      - uploads_data:/app/public/uploads
      - wasm_modules_data:/app/wasm-modules
    restart: always
    deploy:
      replicas: 2 # Stratégie zero-downtime
      update_config:
        parallelism: 1
        delay: 30s
      restart_policy:
        condition: on-failure
        delay: 5s
        max_attempts: 3

  cron:
    build:
      context: .
      target: cron
    environment:
      DATABASE_URL: ${DATABASE_URL}
    depends_on:
      db:
        condition: service_healthy
    volumes:
      - /var/run/dbus:/var/run/dbus
    restart: unless-stopped

volumes:
  db_data:
  uploads_data:
  wasm_modules_data:
```

---

## 4. Endpoint Healthcheck `/api/health`

### Schéma de réponse

```json
{
  "status": "ok",
  "timestamp": "2026-12-28T10:00:00.000Z",
  "uptime": 3600,
  "dependencies": {
    "database": "ok",
    "memory": "ok"
  }
}
```

### Implémentation (`src/app/api/health/route.ts`)

```typescript
import { NextResponse } from "next/server";
import { db } from "@/db";
import { sql } from "drizzle-orm";

export async function GET() {
  const startTime = Date.now();

  try {
    // Vérification base de données
    await db.execute(sql`SELECT 1`);

    const health = {
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      dependencies: {
        database: "ok",
        memory:
          process.memoryUsage().heapUsed <
          0.8 * process.memoryUsage().heapSizeTotal
            ? "ok"
            : "warning",
      },
    };

    return NextResponse.json(health, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : "Erreur inconnue",
      },
      { status: 503 },
    );
  }
}
```

---

## 5. Stratégie Zero-Downtime

### Principe

Coolify/Dokploy utilisent Docker Swarm mode ou Kubernetes-style rolling updates. La stratégie est :

1. **Healthcheck avant mise à jour** : L'endpoint `/api/health` vérifie la santé de la DB
2. **Parallelism = 1** : Mise à jour d'un conteneur à la fois
3. **Delay = 30s** : Pause entre chaque mise à jour
4. **Replicas = 2** : Toujours au moins 1 instance disponible

### Variables d'environnement critiques

```bash
# Base de données
DATABASE_URL=postgres://user:password@host:5432/db

# API Publique (optionnelle pour vitrine client)
API_PUBLIQUE_CLE_PUBLIQUE=your-public-key

# Registre central (optionnel)
REGISTRE_URL=https://registre.example.com
CLIENT_ID=your-client-id

# Services tiers (optionnels)
BREVO_QUOTA_CLE_INTERNE=
STRIPE_WEBHOOK_SECRET=
```

---

## 6. Procédure de Déploiement Coolify/Dokploy

### Étape 1 : Configuration du service

1. Créer un nouveau service dans Coolify/Dokploy
2. Sélectionner "Build with Dockerfile"
3. Spécifier les variables d'environnement ci-dessus
4. Configurer les ports : `3000` → `3000`

### Étape 2 : Build et déploiement

```bash
# Dans Coolify UI ou via CLI
coolify deploy --service=app --wait-for-health

# Ou avec Dokploy CLI
dokploy service update --service-id=app --force-rebuild
```

### Étape 3 : Vérification

```bash
# Vérifier le healthcheck
curl http://localhost:3000/api/health

# Vérifier les logs
coolify logs app -f
```

---

## 7. Volumes persistants

| Volume              | Description                    | Chemin                     |
| ------------------- | ------------------------------ | -------------------------- |
| `db_data`           | Base de données Postgres       | `/var/lib/postgresql/data` |
| `uploads_data`      | Fichiers uploadés utilisateurs | `/app/public/uploads`      |
| `wasm_modules_data` | Modules WASM                   | `/app/wasm-modules`        |

### Volume WASM : permissions après mise à jour

**Quand** : tout déploiement dont le volume `wasm_modules_data` a été créé **avant** le correctif du `Dockerfile` (ajout de `wasm-modules` aux `mkdir` **et** `chown nextjs`), ou dont le dossier `/app/wasm-modules` appartient à `root`. Symptômes : dépôt WASM en `EACCES` / erreur 500. Le correctif du `Dockerfile` ne s'applique qu'après **rebuild de l'étage `runner`** et **ne répare pas** un volume persistant déjà créé en `root:root`.

**Diagnostic** (une commande) :

```bash
docker compose exec app ls -ld /app/wasm-modules
```

Si le propriétaire affiché n'est pas `nextjs`, la correction est nécessaire.

**Correction** :

```bash
docker compose exec app chown -R nextjs:nodejs /app/wasm-modules
```

**Répliques (attention, erreur silencieuse en prod)** : `docker compose exec` ne cible **qu'une seule tâche**. Avec `deploy.replicas: 2` (§3) ou un orchestrateur (Swarm/Coolify), le `chown` doit être exécuté sur **chaque réplique**, sinon une tâche reste en `root` et le dépôt WASM échoue encore parfois selon la tâche servie.

- Compose simple (une tâche par service) : `docker compose exec app chown -R nextjs:nodejs /app/wasm-modules`
- Swarm (Coolify/Dokploy) — le document n'utilise pas `docker service` ; en note, pour chaque tâche : `docker service ps <nom_service>` puis `docker service exec <nom_service> <id_tache> chown -R nextjs:nodejs /app/wasm-modules`

**Rebuild** : le `chown` du `Dockerfile` s'applique uniquement à une **image `runner` reconstruite**, jamais à un volume monté existant. Après un rebuild, si le diagnostic échoue encore, relance la commande de correction ci-dessus. La commande de correction doit être **rejouée après chaque redéploiement** tant que le volume persiste en `root` (le `chown` de l'image ne s'applique pas au volume).

**Vérification finale** : redéployer un module de test et contrôler que l'écriture aboutit (dépôt WASM sans `EACCES`), puis recontrôler le propriétaire avec la commande de diagnostic.

---

## 8. Ressources recommandées

| Paramètre | Développement | Production    |
| --------- | ------------- | ------------- |
| CPU       | 1 core        | 2 cores       |
| Mémoire   | 512 MB        | 1 GB          |
| Storage   | 1 GB          | 10 GB         |
| Réseaux   | 1 port (3000) | 1 port (3000) |

---

## 9. Contournement des erreurs courantes

### Erreur: "Container health check failed"

**Cause** : La base de données n'est pas prête

**Solution** :

```yaml
# Ajouter delay dans la dependance
depends_on:
  db:
    condition: service_healthy
  # Augmenter start_period dans healthcheck
```

### Erreur: "PORT inutilisable"

**Cause** : Le port 3000 est déjà occupé

**Solution** :

```yaml
# Dans docker-compose.prod.yml
ports:
  - "${PORT:-3000}:3000"
```

---

## 10. Checklist de validation

- [ ] Image Docker buildée avec `npm run build`
- [ ] Endpoint `/api/health` accessible et retourne `status: "ok"`
- [ ] Base de données migrée (`npm run db:migrate`)
- [ ] Variables d'environnement présentes
- [ ] Volumes persistants configurés
- [ ] Healthcheck Docker configuré
- [ ] Rolling update activé (replicas ≥ 1)
