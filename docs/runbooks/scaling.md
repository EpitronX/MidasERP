# Runbook — Scaling horizontal

> Principe MidasERP : **un conteneur + une base Postgres dédiée par client**
> (isolation par infrastructure, jamais un filtre `client_id` applicatif).
> Le scaling horizontal se fait donc **par client ajouté**, puis par dimensionnement
> du VPS — pas par réplication d'un pool applicatif partagé.

## 1. Ajouter un client (opération la plus fréquente)

### 1.1 Prérequis

- [ ] Enregistrement DNS `sous-domaine.domaine-racine` → IP du VPS (sinon l'ACME
      Traefik échoue, cf. `infra/README.md`).
- [ ] Palier tarifaire décidé (quotas : contacts, pages publiques — README).
- [ ] `DB_PASSWORD` et `SESSION_SECRET` générés :
      `openssl rand -hex 32` (jamais réutilisés entre clients).

### 1.2 Provisionnement

```sh
# Plafonds du palier Essentiel (150 contacts, 3 pages) :
PLAFOND_CONTACTS_EMAIL=150 PLAFOND_PAGES_PUBLIQUES=3 \
  scripts/provisionner-client.sh <sous-domaine> <db-password> <session-secret> [domaine-racine]
```

Le script crée le projet Compose `client-<sous-domaine>` (fichiers
`docker-compose.yml` + `docker-compose.prod.yml`), build l'image, démarre
`db` → `migrate` → `app`, et affiche l'URL.

### 1.3 Post-provisionnement

- [ ] Créer le premier admin : `ADMIN_EMAIL=... ADMIN_MOT_DE_PASSE=... DATABASE_URL=... npm run db:creer-admin`
- [ ] DSN GlitchTip du client (projet dédié) : `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN`
- [ ] `bash scripts/smoke-tests.sh <sous-domaine>.<domaine>` (health, auth, RBAC, API publique, store, webhook Stripe, push VAPID)
- [ ] Inscrire le client dans le registre + quotas palier
- [ ] Vérifier l'auto-découverte Traefik (§3)

## 2. Ressources VPS — quand scaler la machine

### 2.1 Signaux (alertes `monitoring/alerting-rules.yml`)

| Signal | Seuil | Action |
|---|---|---|
| CPU > 70 % soutenu 15 min | — | Monter d'un palier CPU |
| RAM > 85 % soutenu | `mem > 85%` | Monter RAM **avant** les OOM (l'OOM tue Postgres en premier) |
| Disk > 80 % | `disk > 80%` | Voir §2.3 |
| Connexions DB > 80 % du max | `db connections > 80%` | Augmenter `max_connections` **et** RAM, ou réduire le pool applicatif |
| P95 > 200 ms | `p95 > 200ms` | Profiler avant de scaler : souvent un index manquant, pas un manque de CPU |

### 2.2 Paliers recommandés (ordre de montée)

| Palier | Clients (estimation) | CPU | RAM | Disk |
|---|---|---|---|---|
| S | 1–5 | 2 vCPU | 4 Go | 40 Go SSD |
| M | 5–15 | 4 vCPU | 8 Go | 80 Go SSD |
| L | 15–40 | 8 vCPU | 16 Go | 160 Go SSD |

Ordre de montée : **disk → RAM → CPU**. Postgres et Traefik partagent la RAM
avec l'app ; réserver ≥ 2 Go pour l'OS + Traefik + Unleash + GlitchTip.

### 2.3 Disk avant tout

```sh
docker system df                        # images/déchets
docker builder prune -af                # cache de build
du -sh /var/lib/docker/volumes/*/_data # volumes (uploads, minio, pg_data)
```
Purger : exports > 24 h (`PURGE_EXPORTS_HEURES`), logs > 90 j (`PURGE_LOGS_HEURES`),
orphelines > 30 j (`PURGE_ORPHELINS_HEURES`). **Jamais de purge manuelle de `pg_data`.**
Les sauvegardes partent sur S3 : le local ne doit garder que le working set.

### 2.4 Montée en place (sans downtime)

1. Fenêtre hors usage + snapshot DB (`docs/runbooks/backup-restore.md` §2).
2. Redimensionner le VPS chez l'hébergeur (reboot si exigé → maintenance statuspage).
3. Redémarrer par ordre : `db` (healthy) → `migrate` → `app` → `cron`/`sauvegarde`.
4. `scripts/smoke-tests.sh` + surveillance 30 min.

## 3. Traefik — auto-découverte des services

Traefik (v3.3, projet partagé `infra/docker-compose.yml`) lit les labels Docker :
**aucune reconfiguration manuelle** quand un client est ajouté.

- Chaque service porte `traefik.enable=true`, `traefik.docker.network=midaserp_web`
  et un routeur `Host(\`<domaine>\`)` sur l'entrypoint `websecure` avec
  `certresolver=midaserp` (ACME/Let's Encrypt).
- **Vérifier l'auto-découverte après chaque ajout** :
  ```sh
  docker compose -p <infra> logs traefik --since 5m | grep -i "configuration"
  curl -sI https://<sous-domaine>.<domaine>/api/health   # 200 + HSTS
  ```
- Routage interne : conteneurs sur le réseau externe `midaserp_web`
  (`docker network inspect midaserp_web` doit lister le nouveau conteneur app).
- Échec ACME = DNS mal pointé (§1.1) : corriger le DNS, puis
  `docker compose ... restart traefik` (reprise du certificat).
- Un client retiré : `scripts/arreter-client.sh <sous-domaine>` ; Traefik retire
  le routeur automatiquement quand le conteneur disparaît.

## 4. Scaling applicatif

- **Un conteneur app par client** (standalone Next.js) : scaler = reproduire le
  modèle sur un 2e VPS (sharding par client), pas de réplication d'une instance.
- `docker compose up -d --scale app=2` est **déconseillé** (session cookie HMAC
  compatible, mais uploads sur volume local non partagé) : si besoin, migrer les
  uploads vers MinIO (`MINIO_*`) avant toute réplication.
- Base : pas de réplication lecture/écriture en place — le volume par client reste
  monoposte. Ajouter un client = une nouvelle base, c'est le scaling natif.

## 5. Références

- `scripts/provisionner-client.sh`, `scripts/arreter-client.sh`, `scripts/purger-client.sh`
- `scripts/deploy-registre.sh`, `scripts/smoke-tests.sh`
- `infra/docker-compose.yml`, `infra/docker-compose.registre.yml`, `infra/README.md`
- `monitoring/alerting-rules.yml` — seuils cités
- `docs/runbooks/backup-restore.md`, `docs/runbooks/rollback.md`
