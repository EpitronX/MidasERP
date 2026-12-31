# Guide consolidé — Livraison serveur & Démonstration MidasERP

> **Objectif** : Vue d'ensemble opérationnelle unique pour déployer le registre central, provisionner des clients, et réaliser une démo locale. Ce guide **ne remplace pas** le runbook jour J (`docs/runbook-deploiement-prod.md`) — il s'y réfère pour les commandes exactes et la procédure chronométrée.

---

## 1. Prérequis VPS

| Élément             | Détail                                                                                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **OS / Ressources** | Ubuntu 22.04/24.04 LTS, 2 vCPU / 4 Go RAM, 40 Go SSD                                                             |
| **Outils**          | Docker Engine 24+, Compose v2 (interpolation `${A:-${B}}`), `curl`, `jq`, `openssl`, `git`, Node 22 + npm (hôte) |
| **Ports**           | 80/443 ouverts (défi ACME HTTP-01 Let's Encrypt)                                                                 |
| **Dépôt**           | Clone sur `/opt/midaserp`, branche `phase-2-conception-design` taggée `v<version>-release`                       |
| **`.env` racine**   | Copie de `.env.example` avec valeurs serveur (lu par Compose pour les projets clients)                           |

### 1.1 DNS (créer **avant** tout déploiement)

| Enregistrement                           | Type   | Cible           | Utilité                                 |
| ---------------------------------------- | ------ | --------------- | --------------------------------------- |
| `<domaine-racine>` (ex. `midaserp.com`)  | A/AAAA | IP publique VPS | Vitrine, domaine racine                 |
| `registre.<domaine-racine>`              | A/AAAA | IP publique VPS | Registre central (`REGISTRE_DOMAINE`)   |
| `unleash.<domaine-racine>`               | A/AAAA | IP publique VPS | Feature flags (`UNLEASH_DOMAINE`)       |
| `<sous-domaine-client>.<domaine-racine>` | A/AAAA | IP publique VPS | **Avant** chaque provisionnement client |
| `status.<domaine-racine>` (optionnel)    | CNAME  | Page de statut  | Communication go-live                   |

- **TTL 60 s** sur les enregistrements à basculer, 24 h avant la fenêtre.
- Vérifier : `dig +short registre.midaserp.com` → IP du VPS.

### 1.2 Secrets central-only (⚠️ LACUNE CONNUE)

Ces secrets **ne sont déclarés dans aucun `docker-compose*.yml`** (README.md § « Lacune préexistante ») : ils doivent être injectés **hors Compose** (coffre, variables d'environnement système, ou script d'initialisation) sur le registre central uniquement.

| Variable                                | Portée                                     | Génération                           |
| --------------------------------------- | ------------------------------------------ | ------------------------------------ |
| `BREVO_QUOTA_CLE_INTERNE`               | Registre uniquement                        | `openssl rand -hex 24`               |
| `API_PUBLIQUE_CLE_PRIVEE` (PEM Ed25519) | Registre uniquement                        | `openssl genpkey -algorithm ed25519` |
| `STRIPE_WEBHOOK_SECRET`                 | Registre uniquement (optionnel)            | Fourni par Stripe                    |
| `API_PUBLIQUE_CLE_PUBLIQUE`             | Registre + **chaque client** (même valeur) | `openssl pkey -in … -pubout`         |
| `CLES_API_CLE_INTERNE`                  | Registre + **chaque client** (même valeur) | `openssl rand -hex 24`               |
| `REGISTRE_SECRET`                       | Registre + **chaque client** (même valeur) | `openssl rand -hex 24`               |

> **Rappel** : `API_PUBLIQUE_CLE_PRIVEE` sert à signer les jetons API publique (registre) ; `API_PUBLIQUE_CLE_PUBLIQUE` est injectée dans chaque conteneur client pour vérification locale sans appel réseau (D13).

---

## 2. Livraison du registre central (étape 1 du runbook)

> **Source** : `docs/runbook-deploiement-prod.md` § 2 (commandes exactes reprises ci-dessous).

### 2.1 Infra partagée (Traefik + Unleash + réseau `midaserp_web`)

```bash
cd /opt/midaserp
scripts/deploy-registre.sh midaserp.com admin@midaserp.com - - unleash.midaserp.com
```

- Les deux `-` génèrent `UNLEASH_DB_PASSWORD` et `UNLEASH_API_TOKEN` (affichés **une fois** : reporter au coffre).
- Lance `docker compose -f infra/docker-compose.yml up -d --build`, health checks Traefik `:80`/`:443` et `https://<unleash-domaine>/api/admin/health`.
- **Crée le réseau `midaserp_web`** (externe pour la surcouche registre).
- Ouvrir `https://<unleash-domaine>` → changer le mot de passe admin Unleash par défaut.

### 2.2 Génération de `infra/.env.registre` (sur-ensemble de `infra/.env`)

```bash
cd /opt/midaserp
umask 077
set -a; . infra/.env; set +a
DB_PASSWORD="$(openssl rand -hex 24)"
SESSION_SECRET="$(openssl rand -hex 32)"
BREVO_QUOTA_CLE_INTERNE="$(openssl rand -hex 24)"
CLES_API_CLE_INTERNE="$(openssl rand -hex 24)"
REGISTRE_SECRET="$(openssl rand -hex 24)"
DOMAINE_RACINE="midaserp.com"
REGISTRE_DOMAINE="registre.${DOMAINE_RACINE}"

# Paire Ed25519 API publique
openssl genpkey -algorithm ed25519 -out /root/cle-api-privee.pem
openssl pkey -in /root/cle-api-privee.pem -pubout -out /root/cle-api-publique.pem

{
  printf '# Généré à l étape 1 du runbook — superset de infra/.env.\n'
  printf 'ACME_EMAIL=%s\n'            "$ACME_EMAIL"
  printf 'UNLEASH_DB_PASSWORD=%s\n'   "$UNLEASH_DB_PASSWORD"
  printf 'UNLEASH_API_TOKEN=%s\n'     "$UNLEASH_API_TOKEN"
  printf 'UNLEASH_DOMAINE=%s\n'       "$UNLEASH_DOMAINE"
  printf 'UNLEASH_URL=http://unleash:4242/api/\n'
  printf '\n# Réseau / routage\n'
  printf 'DOMAINE_RACINE=%s\n'        "$DOMAINE_RACINE"
  printf 'REGISTRE_DOMAINE=%s\n'      "$REGISTRE_DOMAINE"
  printf '\n# Base et sessions (registre)\n'
  printf 'DB_PASSWORD=%s\n'           "$DB_PASSWORD"
  printf 'POSTGRES_USER=midaserp\n'
  printf 'POSTGRES_PASSWORD=%s\n'     "$DB_PASSWORD"
  printf 'POSTGRES_DB=midaserp\n'
  printf 'DATABASE_URL=postgres://midaserp:%s@db:5432/midaserp\n' "$DB_PASSWORD"
  printf 'SESSION_SECRET=%s\n'        "$SESSION_SECRET"
  printf '\n# Clés internes du registre\n'
  printf 'BREVO_QUOTA_CLE_INTERNE=%s\n' "$BREVO_QUOTA_CLE_INTERNE"
  printf 'CLES_API_CLE_INTERNE=%s\n'    "$CLES_API_CLE_INTERNE"
  printf 'REGISTRE_SECRET=%s\n'         "$REGISTRE_SECRET"
  printf 'API_PUBLIQUE_CLE_PRIVEE="%s"\n' "$(cat /root/cle-api-privee.pem)"
  printf 'API_PUBLIQUE_CLE_PUBLIQUE="%s"\n' "$(cat /root/cle-api-publique.pem)"
  printf '\n# Optionnels (absents = intégration inactive, jamais d erreur)\n'
  printf 'STRIPE_WEBHOOK_SECRET=\nSENTRY_DSN=\nNEXT_PUBLIC_SENTRY_DSN=\n'
} > infra/.env.registre
chmod 600 infra/.env.registre
rm -f /root/cle-api-privee.pem /root/cle-api-publique.pem
```

Vérification : `docker compose -p registre --env-file infra/.env.registre -f infra/docker-compose.registre.yml config >/dev/null && echo OK`

### 2.3 Application registre (surcouche `infra/docker-compose.registre.yml`)

```bash
cd /opt/midaserp
docker compose -p registre --env-file infra/.env.registre \
  -f infra/docker-compose.registre.yml \
  up -d --build
```

Ordre : `db` (healthy) → `redis` (healthy) → `migrate` (`npm run db:migrate`, exit 0) → `app`.

Vérifications :

```bash
docker compose -p registre --env-file infra/.env.registre -f infra/docker-compose.registre.yml ps
curl -fsS https://registre.midaserp.com/api/health          # {"statut":"ok"}
docker compose -p registre --env-file infra/.env.registre -f infra/docker-compose.registre.yml logs --tail=50 migrate
```

- `migrate` doit être `exited (0)` ; erreur = **stop** (critère NG-2).

### 2.4 Bootstrap base registre (admin + grille tarifaire)

Sur l'hôte (Node 22, base publiée en loopback `127.0.0.1:5433`) :

```bash
cd /opt/midaserp && npm ci
set -a; . infra/.env.registre; set +a
export DATABASE_URL="postgres://midaserp:${DB_PASSWORD}@127.0.0.1:5433/midaserp"

ADMIN_EMAIL=admin@midaserp.com \
ADMIN_MOT_DE_PASSE='<≥ 12 caractères, au coffre>' \
  npm run db:creer-admin                 # rejouer = mise à jour mot de passe

npm run db:seed                          # grille paliers_tarifs + compte Brevo Essentiel
```

**Équipe MIDAS (optionnel)** — rôle `editeur` non assignable via l'UI :

```bash
EDITEUR_EMAIL=… EDITEUR_MOT_DE_PASSE=… npm run db:creer-editeur
```

### 2.5 Checkpoint fin étape 1

- [ ] `https://registre.<domaine-racine>/api/health` → 200 `{"statut":"ok"}`
- [ ] Certificat TLS valide sur `registre.` et `unleash.`
- [ ] `docker compose … ps` : `app` healthy, `migrate` exited 0, `db`/`redis` healthy
- [ ] Admin registre connecté, `db:seed` appliqué (20 paliers : 5 segments × 4 paliers)

---

## 3. Provisionner un conteneur client (étape 2 du runbook)

> **Source** : `docs/runbook-deploiement-prod.md` § 3 + `scripts/provisionner-client.sh` + `infra/README.md`.

### 3.1 DNS du sous-domaine (obligatoire avant provisionnement)

Créer `A/AAAA <sous-domaine>.<domaine-racine>` → IP du VPS. Sans résolution DNS, Let's Encrypt refuse le certificat.

### 3.2 Fiche client dans le registre (SQL depuis l'hôte)

```bash
set -a; . infra/.env.registre; set +a
CF="docker compose -p registre --env-file infra/.env.registre -f infra/docker-compose.registre.yml"
CLIENT_ID=$($CF exec -T db psql -U midaserp -d midaserp -tA -c \
  "INSERT INTO clients (nom, type_structure, email) VALUES ('Association X', 'association', 'contact@association-x.fr') RETURNING id;")
$CF exec -T db psql -U midaserp -d midaserp -c \
  "INSERT INTO abonnements (client_id, palier, statut, date_fin) VALUES ('$CLIENT_ID', 'essentiel', 'actif', now() + interval '1 year');"
echo "CLIENT_ID=$CLIENT_ID"
```

- `-tA` : UUID seul sans en-tête. **Noter le `CLIENT_ID`** (session shell ; le reporter si relancé).
- Sans abonnement, `/api/licence/verifier` renvoie 404 → repli non bloquant (D13) mais options payantes non suivies.

### 3.3 Lancer le provisionnement

```bash
REGISTRE_URL="https://registre.midaserp.com" \
CLIENT_ID="$CLIENT_ID" \
CLES_API_CLE_INTERNE="$CLES_API_CLE_INTERNE" \
API_PUBLIQUE_CLE_PUBLIQUE="$API_PUBLIQUE_CLE_PUBLIQUE" \
REGISTRE_SECRET="$REGISTRE_SECRET" \
PLAFOND_CONTACTS_EMAIL=150 PLAFOND_PAGES_PUBLIQUES=3 \
scripts/provisionner-client.sh association-x '<db-password>' '<session-secret>' midaserp.com
```

Variables fournies par `set -a; . infra/.env.registre` (étape 2.2) + `CLIENT_ID` de l'INSERT.
Le script exécute : `docker compose -p client-association-x -f docker-compose.yml -f docker-compose.prod.yml up -d --build`

### 3.4 Admin du client (base non publiée sur l'hôte)

```bash
cd /opt/midaserp
docker run --rm --network "client-association-x_default" \
  -v "$PWD:/depot" -w /depot \
  -e DATABASE_URL='postgres://midaserp:<db-password>@db:5432/midaserp' \
  -e ADMIN_EMAIL="admin@association-x.fr" \
  -e ADMIN_MOT_DE_PASSE='<≥ 12 caractères, au coffre>' \
  node:22-alpine sh -c "npm ci --no-audit --no-fund && npm run db:creer-admin"
```

- `npm ci` dans le montage (~1 min, réseau sortant requis). Rejouer = mise à jour mot de passe.

### 3.5 Vérifier le lien registre ↔ client

Sur le conteneur client : `GET /api/licence/verifier?clientId=<uuid>` avec l'en-tête `x-cle-interne` → 200 `{"statut":"actif", …}`.

- 400 sans `clientId`, 404 si fiche existe mais sans abonnement, 401 sans `x-cle-interne`.

---

## 4. Démo locale rapide (sans VPS)

> **Source** : `README.md` § « Développement local » + `package.json` scripts + `docs/coord-audit-donnees-demo.md` (avertissement sécurité).

```bash
cp .env.example .env
# Éditer .env : DB_PASSWORD, SESSION_SECRET (obligatoires)
docker compose up
# Démarre Postgres → migrate (applique migrations) → app
```

### 4.1 Seed registre (grille tarifaire + Brevo Essentiel)

```bash
npm run db:seed
```

### 4.2 Seed démo (⚠️ AVERTISSEMENT SÉCURITÉ — BACKDOOR ÉLIMINÉE)

```bash
npm run db:seed-demo
```

**⚠️ NE JAMAIS UTILISER EN PRODUCTION** — Le seed crée un compte administrateur de démo sur la base ciblée.

**État actuel (commit 429fc76 — backdoor éliminée) :**
- **P1-1 (RÉSOLUE)** : Plus de secret public codé en dur. Mot de passe **aléatoire ≥32 caractères** généré via `genererMotDePasseDemo()` (crypto.randomBytes) si `DEMO_MOT_DE_PASSE` absente, affiché **une seule fois** en console. Validation minimale 12 caractères (`motDePasseDemoValide`).
- **P2-1 (RÉSOLUE)** : Garde durcie — en production (`NODE_ENV=production`), le seed est **refusé par défaut** ; autorisation **explicite uniquement** via `DEMO_AUTORISER_PRODUCTION=true` (littéral exact, journalisé). Dérogation `oui`/`false`/autre = refus.
- **P2-2** : Montants de démo insérés comme vraies données financières → faussent KPI/trésorerie si base réelle (inchangé).
- **P3-1 (RÉSOLUE)** : Variables `DEMO_AUTORISER_PRODUCTION` / `DEMO_MOT_DE_PASSE` documentées dans `.env.example`.
- **P3-3** : Consentement marketing fictif `accepteEmails: true` sur contacts démo → annuaire/exports RGPD faussés (inchangé).

> **Usage légitime** : Développement local uniquement, base jetable. En production : `DEMO_AUTORISER_PRODUCTION=true` **explicite requis** + `DEMO_MOT_DE_PASSE` recommandé (sinon généré aléatoirement).

---

## 5. Parcours de démonstration (tableau)

| Parcours                                 | URL                                                      | Prérequis données                                                                  | Rôle / Accès                                                                                | Notes                                                                                                                                                                             |
| ---------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vitrine cliente**                      | `/vitrine`<br>`/vitrine/[id]`<br>`/vitrine/informations` | Pages publiques **publiées** (statut `publié`) + `vitrine_informations` renseignée | Public (sans connexion)                                                                     | Échappement HTML auto (`src/lib/texte-riche.ts`). Badge « Fait avec MIDAS ERP » (masquable `MASQUER_BADGE_MIDASERP` sur Pro/Custom).                                              |
| **Widget iframe**                        | `/widget`                                                | Pages publiques publiées                                                           | Public (iframe)                                                                             | Seule page exemptée de `X-Frame-Options: DENY` (`next.config.ts`). Code à copier depuis page « Pages publiques ».                                                                 |
| **Achat billet + paiement Stripe**       | `/billetterie/[evenementId]` → Stripe Checkout           | Événement publié, billetterie active, `STRIPE_SECRET_KEY` + webhook configuré      | Public (achat) + `billets:lecture` (scan)                                                   | **Clé réelle non testée** (README.md) : vérifier en mode test Stripe avant prod. Webhook `/api/stripe/webhook` (événement `checkout.session.completed`, `STRIPE_WEBHOOK_SECRET`). |
| **Scan billets**                         | `/billets/scan`                                          | Billets émis, caméra navigateur                                                    | `billets:ecriture` (gestionnaire, administrateur) — `mc` n'a que lecture                  | Caméra autorisée uniquement sur cette route (`next.config.ts`).                                                                                                                   |
| **Dashboard Pilotage**                   | `/pilotage`                                              | Données événements, diffusion, questionnaires                                      | `pilotage` (lecture seule KPI + stats questionnaires)                                       | Badge coloré diffusion, bloc « Prochaines dates ».                                                                                                                                |
| **CRUD Admin — Événements**              | `/evenements`                                            | —                                                                                  | `administrateur`, `gestionnaire`                                                            | Création, édition, publication, billetterie, artistes, lieux.                                                                                                                     |
| **CRUD Admin — Contacts**                | `/contacts`                                              | —                                                                                  | `administrateur`, `gestionnaire`                                                            | Plafond `PLAFOND_CONTACTS_EMAIL` (Essentiel = 150). Anonymisation RGPD (`/api/contacts/[id]/anonymiser`).                                                                         |
| **CRUD Admin — Adhérents / Cotisations** | `/adherents`<br>`/cotisations`                           | Adhérents créés                                                                    | `administrateur`, `gestionnaire`                                                            | Génération cotisations, relances, exports.                                                                                                                                        |
| **CRUD Admin — Documents + signature**   | `/documents`                                             | GED active (MinIO ou volume local)                                                 | `administrateur`, `gestionnaire`                                                            | Plafonds `PLAFOND_DOCUMENTS_MO` / `NOMBRE`. Signature électronique (UniversalSign, optionnel).                                                                                    |
| **CRUD Admin — Questionnaires**          | `/questionnaires`                                        | Modèles « Satisfaction » / « Inscription »                                         | `administrateur`, `gestionnaire` (création) ; `mc` (lecture) ; `pilotage` (stats seulement) | Accès public optionnel par questionnaire → `/repondre/[id]`.                                                                                                                      |
| **API publique**                         | `/api/public/docs` (OpenAPI 3.1)                         | Clé API créée via `/parametres-api` (admin)                                        | Jeton Bearer (scopes `table:droit`, ex. `evenements:lecture`)                               | Jeton Ed25519 vérifié localement (`API_PUBLIQUE_CLE_PUBLIQUE`), `clientId === CLIENT_ID`. Scopes fermés (`src/lib/api-publique-scopes.ts`).                                       |
| **Espace artiste**                       | `/mes-evenements`<br>`/mes-paiements`                    | `utilisateurs.artiste_id` renseigné (admin)                                        | `artiste` (lecture seule scoped par ligne)                                                  | Aucun droit table-wide dans matrice (`src/lib/autorisation.ts`). Barre navigation filtrée.                                                                                        |

---

## 6. Vérifications post-déploiement

> **Source** : `docs/runbook-deploiement-prod.md` § 4 (smoke tests) + § 5 (monitoring 30 min).

### 6.1 Health check & smoke tests

```bash
# Registre
./scripts/smoke-tests.sh https://registre.midaserp.com --registre --junit /tmp/smoke-registre.xml
# Client
./scripts/smoke-tests.sh https://midaserp.com --client association-x --api-key '<jeton Bearer API publique>' --junit /tmp/smoke-client.xml
```

- Prérequis : `curl` + `jq` (sinon exit 3).
- Seuil go-live : **0 échec** sur les deux suites.
- Couverture registre : Traefik, Unleash `/health`, `/api/licence/verifier` (401), `/api/modules` (401 RBAC), `/api/store/modules` (200).
- Couverture client : `/api/health`, login (401), RBAC `/api/evenements` (401), API publique (200/401), store, webhook Stripe, clé VAPID.

### 6.2 Monitoring intensif 30 min (J 03:15 → 03:45, toutes les 5 min)

```bash
docker compose -p registre --env-file infra/.env.registre -f infra/docker-compose.registre.yml ps
docker stats --no-stream
docker compose -p registre --env-file infra/.env.registre -f infra/docker-compose.registre.yml logs --since 5m app 2>&1 | grep -cE ' (ERROR|ERR) |"status":5[0-9][0-9]'
curl -o /dev/null -s -w '%{http_code} %{time_total}s\n' https://registre.midaserp.com/api/health
./scripts/smoke-tests.sh https://midaserp.com --client association-x   # rejeu final
```

**Cibles** : 0 erreur 5xx · P95 < 200 ms · `/api/health` 200 · alertes silencieuses · volumes/backup OK.

---

## 7. Go/No-Go & Rollback

> **Source** : `docs/phase-5-go-live-plan.md` § 3 (critères) + § 5 (rollback) + `docs/runbook-deploiement-prod.md` § 6–7.

### 7.1 Critères Go (tous obligatoires)

| #    | Critère                                                                  | Preuve                          |
| ---- | ------------------------------------------------------------------------ | ------------------------------- |
| G-1  | Checklist pré-déploiement 100 % (`docs/phase-5-deployment-checklist.md`) | Sign-offs complets              |
| G-2  | 3 cycles migration à blanc sur clone staging                             | `scripts/test-migration.ts`     |
| G-3  | Tests d'intégration verts sur staging                                    | `scripts/test-integration.ts`   |
| G-4  | Tests performance cibles (P-001, P-003)                                  | `scripts/test-performance.ts`   |
| G-5  | UAT finale signée                                                        | `docs/phase-4-uat-checklist.md` |
| G-6  | Image `v<version>-release` buildée, scannée, taggée                      | Artefacts CI                    |
| G-7  | Rollback testé **< 5 min** sur staging                                   | Chronométré                     |
| G-8  | Secrets injectés, TLS valide, DNS propagé                                | Vérification manuelle           |
| G-9  | Équipe on-call briefée, runbooks accessibles                             | Checklist briefing              |
| G-10 | Communication J-1 envoyée                                                | Copie e-mail/notification       |

### 7.2 Critères No-Go (un seul suffit)

NG-1 : Item bloquant checklist non résolu · NG-2 : Échec migration (1/3 cycles) · NG-3 : Test intégration/performance rouge · NG-4 : Anomalie bloquante UAT · NG-5 : Image non conforme (CVE high, taille, build fail) · NG-6 : Rollback > 5 min ou échoue · NG-7 : Secret manquant, TLS invalide, DNS non propagé · NG-8 : Indisponibilité rôle critique · NG-9 : Incident majeur en cours.

> **Règle** : Décision consignée par écrit (canal `#go-live-<version>` + e-mail), signée COORD1 + Tech Lead.

### 7.3 Rollback infrastructure — cible **< 5 min** (sans perte de données)

```bash
# J-1 (préparation) : figer images en service comme repli
docker tag registre-app:latest registre-app:rollback
docker tag registre-migrate:latest registre-migrate:rollback

# ── Déclenchement ──────────────────────────────────────────────
# 1. Couper trafic (mode maintenance Traefik / page statique)    [~1 min]
# 2. Revenir aux images précédentes, SANS rebuild
cd /opt/midaserp && REGISTRE_TAG=rollback docker compose -p registre \
  --env-file infra/.env.registre -f infra/docker-compose.registre.yml up -d --no-build
# 3. Health checks + smoke tests                                  [~2 min]
curl -fsS https://registre.midaserp.com/api/health
./scripts/smoke-tests.sh https://registre.midaserp.com --registre
# 4. Rouvrir trafic / rétablir DNS si basculé                      [~1 min]
# 5. Communication : canal #go-live + statuspage + e-mail clients
```

Conteneurs clients : `scripts/arreter-client.sh <sous-domaine>` ou `docker compose -p client-<sous-domaine> down` puis reprovisionnement version précédente.

### 7.4 Rollback avec base de données — cible **< 20 min**

Déclencher **uniquement sur décision COORD1 + DBA** (perte écritures depuis snapshot J 02:02) :

```bash
cd /opt/midaserp
CF="docker compose -p registre --env-file infra/.env.registre -f infra/docker-compose.registre.yml"
mkdir -p /var/backups/midaserp

# 1. Snapshot pré-go-live (chaque déploiement)                   [~2 min]
$CF exec -T db pg_dump -U midaserp -Fc midaserp > /var/backups/midaserp/registre-pre-go-live-$(date +%Y%m%d-%H%M).dump

# 2. Arrêt app + restauration (décision COORD1 + DBA)            [~10 min]
$CF stop app
$CF exec -T db pg_restore -U midaserp -d midaserp --clean --if-exists < /var/backups/midaserp/registre-pre-go-live-<timestamp>.dump

# 3. Redémarrage version précédente (REGISTRE_TAG=rollback restaure AUSSI l'image migrate)  [~5 min]
REGISTRE_TAG=rollback $CF up -d --no-build
curl -fsS https://registre.midaserp.com/api/health
./scripts/smoke-tests.sh https://registre.midaserp.com --registre
```

---

## 8. Limites connues & vigilance démo

> **Source** : `README.md` § « Limites connues » + `docs/coord-audit-donnees-demo.md` + `docs/runbook-deploiement-prod.md` § 1.4.

| Domaine                        | Limite                                                                                                              | Impact démo / prod                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Clés réelles non testées**   | Stripe (paiement/renouvellement), DeepL (traduction vitrine), Brevo (envoi e-mails), age/S3 (sauvegardes chiffrées) | **Risque prod** : vérifier en mode test avant go-live. Dégradation silencieuse si variables absentes (AGENTS.md).                   |
| **Limiteur = Postgres `rate_limit_counters`** | Migration 0035, API async, multi-instance, fail-open si DB indispo | Remplace l'ancien limiteur en mémoire. Persistant, multi-instance, dégradation silencieuse (fail-open). |
| **Pas de tests d'intégration** | Uniquement tests unitaires (Vitest, 723 tests) ; pas de base Postgres de test ni tests HTTP réels                   | Détection régressions API/DB limitée. CI ne couvre que logique pure (`src/lib/`).                                                   |
| **Pagination absente**         | Listes (Événements, Contacts, etc.) sans pagination ni recherche                                                    | Acceptable volume association ; à revoir si données grossissent.                                                                    |
| **Volume WASM chown**          | `/app/wasm-modules` (volume `wasm_modules_data`)                                                                    | Après mise à jour : `chown` nécessaire si UID/GID changent (jamais servi en statique).                                              |
| **Seed démo (P1-1)**           | Compte admin `admin.demo@midaserp.local` / mot de passe **aléatoire ≥32 car.** (ou `DEMO_MOT_DE_PASSE`) — backdoor **éliminée** (commit 429fc76) | **Ne jamais lancer `db:seed-demo` sur base réelle** — crée un compte admin de démo. En prod : `DEMO_AUTORISER_PRODUCTION=true` explicite requis. |
| **`db:seed` idempotent**       | Upsert paliers + réutilisation compte Brevo par nom (plus de doublon/UUID régénéré)                                 | Lancer une fois par base neuve par précaution. Plus de doublons ni reset compteur Brevo.                                              |
| **Secrets central-only**       | `BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` absents de `docker-compose*.yml`      | Injection hors Compose obligatoire (coffre, script init). Lacune documentée README.md.                                              |

---

## 9. Références croisées (pour aller plus loin)

| Document                               | Rôle                                                                                                |
| -------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `docs/runbook-deploiement-prod.md`     | **Procédure jour J** — commandes exactes, chronométrage, smoke tests, monitoring, rollback détaillé |
| `docs/phase-5-deployment-checklist.md` | Checklist pré-déploiement 160+ items (porte d'entrée go-live)                                       |
| `docs/phase-5-go-live-plan.md`         | Planning J-7→J+7, rôles, critères Go/No-Go, communication, rollback                                 |
| `infra/README.md`                      | Installation VPS 1× (Traefik + Unleash), DNS avant provisionnement                                  |
| `infra/docker-compose.registre.yml`    | Surcouche registre (db, redis, migrate, app, réseau `midaserp_web`)                                 |
| `scripts/provisionner-client.sh`       | Provisionnement conteneur client (usage, variables, plafonds)                                       |
| `scripts/smoke-tests.sh`               | Suite de tests automatisés (registre + client, JUnit)                                               |
| `README.md`                            | Décisions D12–D25, architecture, API publique, limites connues                                      |
| `AGENTS.md`                            | Conventions, commandes, architecture, règles coordination                                           |
| `docs/coord-audit-donnees-demo.md`     | Audit sécurité seed démo (P1-1, P2-1, P2-2, P3-1, P3-3)                                             |

---

> **Dernière mise à jour** : 31/12/2026 — Synthèse des sources v`phase-2-conception-design`. Ce guide est un document **vivant** : toute divergence constatée lors d'un déploiement réel doit y être reportée avant le prochain go-live.
