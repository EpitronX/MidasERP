# Targets Docker et Volumes

## Targets Dockerfile

| Target | Rôle |
|--------|------|
| **deps** | Installe les dépendances npm (`npm ci`) |
| **builder** | Build Next.js complet avec variables d'environnement |
| **migrator** | Exécute les migrations Drizzle ORM (`npx drizzle-kit migrate`) |
| **cron** | Conteneur crond avec jobs planifiés (traductions, purge, webhooks) |
| **sauvegarde** | Dump quotidien chiffré vers stockage S3 (age + aws-cli) |
| **runner** | Application Next.js en mode production standalone |

## Volumes Docker

| Volume | Utilisation |
|--------|---------------|
| `db_data` | Données PostgreSQL |
| `uploads_data` | Photos des pages publiques |
| `wasm_modules_data` | Modules WASM du store |
| `documents_data` | Documents GED |
| `chatter_data` | Pièces jointes du chatter |
| `minio_data` | Données MinIO (GED objet S3) |