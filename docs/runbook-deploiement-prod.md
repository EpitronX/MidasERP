# Runbook — Déploiement production (registre central + premier client)

## Objet et périmètre

Procédure opérationnelle, pas à pas, pour mettre MidasERP en production sur
un VPS unique :

1. **Registre central** : Traefik + Unleash (`infra/docker-compose.yml`,
   déployés une fois par serveur) puis l'application registre
   (`infra/docker-compose.registre.yml`).
2. **Premier conteneur client** : conteneur + base dédiés, roulé par
   `scripts/provisionner-client.sh`.

Basé sur `docs/phase-5-go-live-plan.md` (planning, rôles, Go/No-Go,
rollback) et `docs/phase-5-deployment-checklist.md` (porte d'entrée).

> **Ordre obligatoire** : étape 1 (registre) avant étape 2 (client) — le
> réseau partagé `midaserp_web` et les certificats TLS sont créés par
> l'étape 1, et chaque client les rejoint ensuite.

---

## 0. Pré-requis VPS

### 0.1 Hôte et logiciels

| Pré-requis | Vérification | Commentaire |
|---|---|---|
| VPS Linux x86_64, 2 vCPU / 4 Go min. | `nproc && free -m` | Dépend du nombre de clients hébergés |
| Docker Engine + plugin Compose v2 | `docker compose version` | Requis par tous les scripts |
| `curl`, `jq`, `openssl` | `command -v curl jq openssl` | `jq` exigé par les smoke tests (exit 3 sinon) |
| Accès root/sudo, port 80/443 ouverts | `curl -sI http://localhost:80` | Défi HTTP-01 de Let's Encrypt |
| Code déployé sur le VPS | `git clone … && git checkout <tag>` | Tag `v<version>-release` figé à J-1 (code freeze) |

### 0.2 DNS

- Enregistrement **A** du domaine racine → IP publique du VPS.
- Enregistrement **A** `registre.<domaine-racine>` → même IP (cf.
  `REGISTRE_DOMAINE`, défaut `registre.<domaine-racine>`).
- Enregistrement **A** `unleash.<domaine-racine>` → même IP (admin
  Unleash, éditeur seul).
- **Wildcard** `*.<domaine-racine>` → même IP (sous-domaines clients, un
  enregistrement par client suffit aussi).
- Propagation vérifiée avant de lancer l'étape 1 : sans résolution DNS
  correcte, Let's Encrypt refuse le certificat (cf. `infra/README.md`).

### 0.3 SSL/TLS

- Géré par Traefik : résolveur ACME `midaserp`, défi HTTP-01 sur
  l'entrypoint `web`, stockage `/letsencrypt/acme.json` (volume
  `traefik_certs`). Renouvellement automatique.
- `ACME_EMAIL` (contact Let's Encrypt) obligatoire : c'est l'une des
  variables posées par `scripts/deploy-registre.sh`.

### 0.4 Secrets et variables

| Fichier | Contenu | Généré par |
|---|---|---|
| `infra/.env` | `ACME_EMAIL`, `UNLEASH_DB_PASSWORD`, `UNLEASH_API_TOKEN`, `UNLEASH_DOMAINE` | `scripts/deploy-registre.sh` (les secrets passés `-` sont générés via `openssl` et affichés une fois : à reporter) |
| `infra/.env.registre` | sur-ensemble du précédent + variables de l'app registre (modèle ci-dessous) | `scripts/deploy-registre.sh` ; à créer/compléter à la main si la version du script ne le produit pas encore |
| `.env` (racine, conteneur client) | `DB_PASSWORD`, `SESSION_SECRET`, `CLIENT_ID`, `REGISTRE_URL`, `API_PUBLIQUE_CLE_PUBLIQUE`, quotas palier… | à la provision du client (étape 2) |

**Modèle `infra/.env.registre`** (jamais commité — `.env*` en `.gitignore`,
cf. checklist S-01) :

```bash
# 1. base : reprendre les clés déjà persistées par deploy-registre.sh
cp infra/.env infra/.env.registre
chmod 600 infra/.env.registre

# 2. ajouter les variables de l'app registre central
cat >> infra/.env.registre <<'EOF'
DOMAINE_RACINE=midaserp.com
REGISTRE_DOMAINE=registre.midaserp.com
DB_PASSWORD=<mot de passe Postgres du registre, ≥ 12 caractères>
SESSION_SECRET=<valeur aléatoire longue, ex. openssl rand -hex 32>
# Secrets central-only (jamais sur un conteneur client) :
BREVO_QUOTA_CLE_INTERNE=<openssl rand -hex 32>
API_PUBLIQUE_CLE_PRIVEE=<PEM Ed25519, openssl genpkey -algorithm ed25519>
STRIPE_WEBHOOK_SECRET=<secret endpoint Stripe>
# Présents sur le registre ET sur chaque client :
CLES_API_CLE_INTERNE=<openssl rand -hex 32>
API_PUBLIQUE_CLE_PUBLIQUE=<clé publique dérivée de l'API_PUBLIQUE_CLE_PRIVEE>
REGISTRE_SECRET=<secret partagé registre/clients>
EOF
```

Rappels (cf. README et `AGENTS.md`) :

- Les secrets central-only `BREVO_QUOTA_CLE_INTERNE`,
  `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` ne sont **pas**
  injectés par les compose files : les renseigner ici explicitement
  (checklist I-06).
- `NEXT_PUBLIC_*` sont des arguments de **build** (figées dans le bundle),
  jamais des secrets.
- Toute intégration optionnelle absente (Stripe, DeepL, Brevo, VAPID,
  WhatsApp…) dégrade silencieusement, sans erreur au démarrage.

### 0.5 Checklist d'entrée

- [ ] `docs/phase-5-deployment-checklist.md` validée à **100 %**, sign-offs
      complets (critère G-1).
- [ ] Image `runner` buildée, scannée, taggée `v<version>-release` (G-6).
- [ ] Rollback testé < 5 min sur staging (G-7).
- [ ] Équipe on-call briefée, canal `#go-live-<version>` ouvert (G-9).
- [ ] Communication J-1 envoyée aux clients (G-10).

---

## Étape 1 — Déploiement du registre central

### 1.1 Socle partagé (Traefik + Unleash + réseau + TLS)

```bash
cd <racine-du-depot>
scripts/deploy-registre.sh <domaine-racine> <email-acme> - - <unleash-domaine>
# ex. : scripts/deploy-registre.sh midaserp.com admin@midaserp.com - - unleash.midaserp.com
```

- Les deux `-` génèrent `UNLEASH_DB_PASSWORD` et `UNLEASH_API_TOKEN` via
  openssl et les affichent **une fois** : à reporter dans `infra/.env`
  puis dans le `.env` de chaque client.
- Le script persiste `infra/.env`, lance
  `docker compose -f infra/docker-compose.yml up -d --build`, puis
  health-checke Traefik :80/:443 et
  `https://<unleash-domaine>/api/admin/health`.
- Codes de sortie : `0` OK, `1` échec docker/santé, `2` usage/prérequis.
- Ensuite : changer immédiatement le mot de passe admin par défaut
  d'Unleash (`infra/README.md`).

### 1.2 Application registre (surcouche `infra/docker-compose.registre.yml`)

```bash
# Pré-requis : infra/.env.registre existe (modèle section 0.4)
docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  config -q            # validation de la configuration, sans rien démarrer

docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  up -d --build
```

Ordre garanti par les dépendances : `db` (sain) → `redis` (sain) +
`migrate` (`npm run db:migrate`, exit 0) → `app` (sain) ; Traefik publie
l'app sur `Host(REGISTRE_DOMAINE)` en `websecure` (TLS résolveur
`midaserp`).

Vérifications :

```bash
docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  ps                                  # tous les services healthy/exited 0
docker compose … logs migrate         # migrations appliquées, 0 erreur
curl -fsS https://registre.<domaine-racine>/api/health   # {"statut":"ok"}
```

Base initiale : `npm run db:seed` (grille `paliers_tarifs` + compte Brevo
Essentiel) et `ADMIN_EMAIL=… ADMIN_MOT_DE_PASSE=… DATABASE_URL=…
npm run db:creer-admin` (mot de passe ≥ 12 caractères) — à l'intérieur du
conteneur ou depuis la machine avec `DATABASE_URL` du registre.

---

## Étape 2 — Provisionnement du premier client

1. **DNS d'abord** : créer l'enregistrement
   `<sous-domaine>.<domaine-racine>` → IP du VPS (sinon Let's Encrypt
   échoue, cf. `infra/README.md`).
2. **Lancer le provisionnement** :

```bash
DB_PASSWORD="$(openssl rand -hex 24)"        # à conserver
SESSION_SECRET="$(openssl rand -hex 32)"     # à conserver
PLAFOND_CONTACTS_EMAIL=150 PLAFOND_PAGES_PUBLIQUES=3 \
REGISTRE_URL=https://registre.<domaine-racine> \
CLIENT_ID=<uuid-du-client-dans-la-table-clients> \
API_PUBLIQUE_CLE_PUBLIQUE=<cle-publique-ed25519> \
  scripts/provisionner-client.sh <sous-domaine> "$DB_PASSWORD" "$SESSION_SECRET" <domaine-racine>
```

- Le script lance `docker compose -p client-<sous-domaine> -f
  docker-compose.yml -f docker-compose.prod.yml up -d --build`
  (conteneur + base dédiés, labels Traefik, réseau `midaserp_web`).
- Plafonds de palier (`PLAFOND_*`), Stripe, Sentry, DeepL, OpenReplay :
  variables optionnelles documentées dans `.env.example` ; absentes =
  comportement par défaut / intégration désactivée.
- **Non bloquant (D13)** : sans `REGISTRE_URL`/`CLIENT_ID`, le client
  démarre quand même, en repli (cache, valeurs par défaut).

3. **Créer le premier admin du client** :

```bash
docker compose -p client-<sous-domaine> exec app \
  npx tsx -e "…"   # ou, depuis la racine, avec DATABASE_URL du client :
ADMIN_EMAIL=… ADMIN_MOT_DE_PASSE=… DATABASE_URL=… npm run db:creer-admin
```

---

## Étape 3 — Smoke tests

Prérequis : `curl` + `jq` (sinon exit 3). Codes : `0` OK, `1` échec,
`2` usage, `3` injoignable.

### 3.1 Registre central

```bash
./scripts/smoke-tests.sh https://<domaine-racine> --registre
# optionnel : --junit smoke-registre.xml
```

Couvre : Traefik (racine), Unleash (`/api/admin/health` ou repli
`/health`), `/api/licence/verifier` (400 sans clientId), `/api/modules`
(401 sans session = filet RBAC), `/api/store/modules` (200).

### 3.2 Conteneur client

```bash
./scripts/smoke-tests.sh https://<domaine-racine> --client <sous-domaine> \
  --api-key "<jeton-bearer-api-publique>" --junit smoke-client.xml
```

Couvre : `/api/health` (200 + `{"statut":"ok"}`), login bidon (401),
`/api/evenements` (401 sans session), API publique (200 avec clé / 401
sans), store, webhook Stripe (400 sans signature), clé push VAPID.

**Critère** : exit 0 sur les deux cibles. Un seul test rouge = pas de
bascule (section Go/No-Go).

---

## Étape 4 — Bascule DNS + monitoring 30 min

1. **Bascule** (si l'instance précédente est derrière un autre
   enregistrement ou un autre hôte) : basculer l'enregistrement A du
   domaine racine / du registre vers le VPS, ou activer la route Traefik
   cible ; `curl -I https://<domaine-racine>` doit servir le nouveau
   certificat et le nouveau build.
2. **Redémarrage propre éventuel** : couper le mode maintenance, ouvrir
   le trafic (message `#go-live` + statuspage).
3. **Monitoring intensif 30 min** (DevOps + Tech Lead), fenêtre
   standard 02:00–04:00 UTC, durée max 2 h :

| Indicateur | Seuil | Source |
|---|---|---|
| Erreurs 5xx | 0 (alerte si > 1 % / 5 min) | logs Traefik + Prometheus/Grafana |
| Latence P95 | < 200 ms (alerte si > 500 ms) | monitoring |
| `/api/health` | 200 en continu | health check / load balancer |
| CPU / RAM / disque | CPU < 80 %, RAM < 85 %, disque < 80 % | `docker stats`, node exporter |
| Logs conteneurs | 0 pile trace en boucle | `docker compose logs -f --since 5m` |
| Re-nouvellement TLS | certificat valide, sans erreur ACME | `openssl s_client`, logs Traefik |

4. **Go-Live validé** à J 04:00 : communication fin de fenêtre (email +
   statuspage), passage en hypercare J+1 (`docs/phase-5-go-live-plan.md`
   §1).

---

## Critères Go / No-Go (checklist 100 %)

Décision **GO** = les 10 critères G-1…G-10 de
`docs/phase-5-go-live-plan.md` §3 sont tous satisfaits, avec preuve :

| # | Critère | Preuve |
|---|---|---|
| G-1 | Checklist pré-déploiement **100 %** (`docs/phase-5-deployment-checklist.md`) | Sign-offs complets |
| G-2 | 3 cycles de migration à blanc OK | `scripts/test-migration.ts` |
| G-3 | Tests d'intégration verts sur staging | `scripts/test-integration.ts` |
| G-4 | Performance cible atteinte (P95 < 200 ms) | `scripts/test-performance.ts` |
| G-5 | UAT signée | `docs/phase-4-uat-checklist.md` |
| G-6 | Image `v<version>-release` scannée, < 500 Mo | CI |
| G-7 | Rollback testé < 5 min | Chronomètre, documenté |
| G-8 | Secrets injectés, SSL valide, DNS propagé | Vérif. manuelle + monitoring |
| G-9 | On-call briefé, runbooks accessibles | Checklist briefing |
| G-10 | Communication J-1 envoyée | Copie email/Slack |

**NO-GO** = un seul critère NG-1…NG-9 en « Non » suffit (item bloquant
checklist, migration échouée, test rouge, anomalie UAT, image non
conforme, rollback > 5 min, secrets/DNS/SSL manquants, équipe critique
absente, incident majeur en cours). Décision consignée par écrit (canal
`#go-live` + email), signée COORD1 + Tech Lead.

---

## Procédure de rollback

### Déclenchement (décision < 5 min)

Critères R-1…R-7 : 5xx > 1 % / 5 min, P95 > 500 ms, 3 échecs
`/api/health` consécutifs, migration partielle (`__drizzle_migrations` ≠
journal), fonctionnalité critique cassée, perte/corruption de données,
faille de sécurité. Décision conjointe COORD1 + Tech Lead.

### Rollback infra — cible **< 5 min** (sans migration appliquée / non destructive)

```bash
# 1. Rétablir l'image précédente (taguée v<version-1>-rollback à J-1)
docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  down
docker compose --env-file infra/.env.registre \
  -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  up -d --build   # avec le tag/commit précédent, ou :
#    docker tag midaserp/registre:v<version-1>-rollback <image courante>

# 2. Conteneur client concerné (le cas échéant)
scripts/arreter-client.sh <sous-domaine>     # ou relancer provisionner-client.sh

# 3. Bascule DNS/Traefik vers l'instance précédente (si blue/green)

# 4. Santé + smoke tests
curl -fsS https://registre.<domaine-racine>/api/health
./scripts/smoke-tests.sh https://<domaine-racine> --registre
./scripts/smoke-tests.sh https://<domaine-racine> --client <sous-domaine>

# 5. Communication : canal #go-live + statuspage + email clients
```

### Rollback avec DB — cible **< 20 min** (migration appliquée)

```bash
# 1. Snapshot pré-go-live (pris à J 02:02, cf. checklist jour J §2)
ls -l /backups/pre-go-live-<timestamp>.dump

# 2. Arrêt applicatif puis restauration
docker compose … stop app migrate
pg_restore -d <db-du-registre> --clean --if-exists /backups/pre-go-live-<timestamp>.dump

# 3. Repartir sur l'image précédente, health check, smoke tests (ci-dessus)
```

> ⚠️ Restauration = **perte des données écrites depuis le snapshot**
> (depuis 02:00) : décision COORD1 + DBA uniquement, communication
> clients obligatoire (« maintenance prolongée, retour version
> précédente, données depuis 02:00 restaurées »).

### Temps maximum

| Phase | Cible |
|---|---|
| Détection → décision | 5 min |
| Rollback infra (Docker/DNS) | 3 min |
| Rollback DB (si nécessaire) | 10 min |
| **Total** | **< 5 min** (infra seule) · **< 20 min** (avec DB) |

### Post-rollback

1. RCA (blameless) sous **24 h**, post-mortem publié sous **48 h**
   (checklist B-10).
2. Correction + re-validation complète (checklist, tests, UAT si
   régression métier).
3. Re-programmation du go-live : minimum **J+2** après correction
   déployée sur staging.
4. Communication clients : nouvel créneau, excuses, transparence.

---

## Contacts d'urgence et communication

| Rôle | Nom | Téléphone | Email | Dispo go-live |
|------|-----|-----------|-------|----------------|
| COORD1 (pilotage, décision Go/No-Go + rollback) | | | | J-1 → J+1 H24 |
| Tech Lead | | | | J 01:30–04:30 |
| DevOps / Infra | | | | J 01:30–04:30 |
| DBA | | | | J 01:30–04:30 |
| Support L1 | | | | J+1 08:00–20:00 |
| Direction (escalade) | | | | Sur appel |

- **Canal** : `#go-live-<version>` (Slack/Teams) + appel vidéo permanent
  pendant la fenêtre ; statuspage publique (`status.<domaine>`) mise à
  jour à chaque jalon (début, ouverture, fin, rollback).
- **J-7** : planning + impact + contacts urgence → clients/support.
  **J-1** : rappel fenêtre. **J 02:00** : début, mode maintenance.
  **J 02:30** : migrations OK. **J 03:00** : ouverture trafic.
  **J 04:00** : fin, résumé. **J+1** : bilan hypercare. **J+3** : rex.
  (détail : `docs/phase-5-go-live-plan.md` §4)
- **Post-mortem** : modèle blameless prêt, publié < 48 h après incident
  majeur ; actions d'amélioration suivies jusqu'à clôture (J+7).

---

## Références

- `docs/phase-5-go-live-plan.md` — planning J-7→J+7, rôles, Go/No-Go, rollback
- `docs/phase-5-deployment-checklist.md` — checklist pré-déploiement (100 %)
- `docs/phase-6-deploiement-production.md` — livrables et garde-fous de phase
- `scripts/deploy-registre.sh` — déploiement du socle (Traefik + Unleash)
- `scripts/provisionner-client.sh` — provisionnement d'un client
- `scripts/smoke-tests.sh` — smoke tests registre / client
- `scripts/arreter-client.sh`, `scripts/purger-client.sh`, `scripts/sauvegarde-chiffree.sh`
- `infra/docker-compose.yml`, `infra/docker-compose.registre.yml`, `infra/README.md`
- `docker-compose.yml`, `docker-compose.prod.yml`, `README.md`, `AGENTS.md`
