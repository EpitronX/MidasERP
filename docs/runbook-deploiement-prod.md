# Runbook — Déploiement production (registre central + premier conteneur client)

> **Phase 6 — exécution jour J.** Ce runbook décrit, **dans l'ordre, la commande à
> taper sur le VPS**. Il prolonge `docs/phase-5-go-live-plan.md` (planning, rôles,
> Go/No-Go, rollback, communication) et `docs/phase-5-deployment-checklist.md`
> (checklist pré-déploiement, porte d'entrée du go-live) ; il ne s'y substitue pas.

**Périmètre** : registre central (Traefik + Unleash + application MidasERP + Postgres +
Redis, `infra/docker-compose.yml` + `infra/docker-compose.registre.yml`), puis premier
conteneur client dédié (`docker-compose.yml` + `docker-compose.prod.yml`,
`scripts/provisionner-client.sh`).

**Fenêtre de maintenance** : 02:00–04:00 UTC, **2 h maximum**. Au-delà → déclenchement
du rollback (§ 7). Canal pendant la fenêtre : `#go-live-<version>` + appel vidéo.

**Variables d'exécution** : `infra/.env.registre` (généré § 2.2) sert **deux fois** :
`--env-file` pour l'interpolation `${…}` (ACME_EMAIL, UNLEASH__, DOMAINE_RACINE,
REGISTRE_DOMAINE, DB_PASSWORD, POSTGRES__) et `env_file` des services `migrate` /
`app` pour les clés runtime (DATABASE_URL, SESSION_SECRET, secrets central-only).
Fichier **obligatoire** : Compose refuse de démarrer tant qu'il est absent, et sans
`POSTGRES_PASSWORD` le service `db` s'arrête au premier démarrage.

---

## 1. Pré-requis VPS

### 1.1 Matériel, OS et outils

| Prérequis                                                              | Vérification                            | Commentaire                                                                                                                                                                               |
| ---------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ubuntu 22.04/24.04 LTS, 2 vCPU / 4 Go, 40 Go SSD                       | `df -h`, `free -h`                      | Un seul VPS héberge registre + clients (isolation par conteneur)                                                                                                                          |
| Docker Engine 24+                                                      | `docker version`                        |                                                                                                                                                                                           |
| Plugin Compose v2 (interpolation imbriquée `${A:-${B}}`)               | `docker compose version`                | Requis par `infra/docker-compose.registre.yml`                                                                                                                                            |
| `curl`, `jq`, `openssl`, `git`                                         | `command -v curl jq openssl git`        | `jq` indispensable à `scripts/smoke-tests.sh` (sinon exit 3)                                                                                                                              |
| Node 22 + npm (sur l'hôte)                                             | `node -v`                               | Uniquement pour `npm run db:creer-admin` / `db:seed` (§ 2.4)                                                                                                                              |
| Ports 80/443 ouverts (pare-feu + sécurité du VPS)                      | `curl -sI http://localhost:80`          | Défi ACME HTTP-01 de Let's Encrypt                                                                                                                                                        |
| Clone du dépôt sur le VPS                                              | `git -C /opt/midaserp status`           | Branche `phase-2-conception-design` taggée `v<version>-release` (gel, J-1)                                                                                                                |
| `.env` à la racine du dépôt (copie de `.env.example`, valeurs serveur) | `test -f /opt/midaserp/.env && echo OK` | Compose le lit depuis le répertoire projet : indispensable aux commandes des projets **clients** (`scripts/arreter-client.sh`, `down`) qui n'exportent pas `DB_PASSWORD`/`SESSION_SECRET` |

### 1.2 DNS

Créer **avant** tout déploiement (sinon l'ACME échoue, cf. `infra/README.md`) :

| Enregistrement                           | Type   | Cible              | Utilité                                       |
| ---------------------------------------- | ------ | ------------------ | --------------------------------------------- |
| `<domaine-racine>` (ex. `midaserp.com`)  | A/AAAA | IP publique du VPS | Vitrine, domaine racine                       |
| `registre.<domaine-racine>`              | A/AAAA | IP publique du VPS | Registre central (`REGISTRE_DOMAINE`)         |
| `unleash.<domaine-racine>`               | A/AAAA | IP publique du VPS | Feature flags (`UNLEASH_DOMAINE`)             |
| `<sous-domaine-client>.<domaine-racine>` | A/AAAA | IP publique du VPS | **Avant** le provisionnement de chaque client |
| `status.<domaine-racine>` (optionnel)    | CNAME  | Page de statut     | Communication go-live                         |

- Abaisser le **TTL à 60 s** sur les enregistrements à basculer, 24 h avant la fenêtre.
- Vérifier : `dig +short registre.midaserp.com` → IP du VPS ; `dig +short <client>.…`.

### 1.3 SSL / TLS

- Résolveur **`midaserp`** (ACME HTTP-01, e-mail `ACME_EMAIL`) configuré dans
  `infra/docker-compose.yml` ; certificats stockés dans le volume `traefik_certs`.
- Redirection HTTP → HTTPS globale (entrypoint `web` → `websecure`).
- Vérification après déploiement :
  ```bash
  curl -sI https://registre.midaserp.com/ | head -1        # HTTP/2 200 ou 30x
  echo | openssl s_client -servername registre.midaserp.com -connect registre.midaserp.com:443 2>/dev/null | openssl x509 -noout -dates
  ```

### 1.4 Secrets (aucun dans git, aucun dans l'image — AGENTS.md)

| Variable                                                | Portée                                      | Génération                                        |
| ------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------- |
| `ACME_EMAIL`                                            | registre (infra)                            | e-mail de contact Let's Encrypt                   |
| `DB_PASSWORD`                                           | registre (base `midaserp`)                  | `openssl rand -hex 24`                            |
| `SESSION_SECRET`                                        | registre (app)                              | `openssl rand -hex 32`                            |
| `BREVO_QUOTA_CLE_INTERNE`                               | **registre uniquement**                     | `openssl rand -hex 24`                            |
| `CLES_API_CLE_INTERNE`                                  | registre **et** chaque client (même valeur) | `openssl rand -hex 24`                            |
| `API_PUBLIQUE_CLE_PRIVEE` (PEM Ed25519)                 | **registre uniquement**                     | `openssl genpkey -algorithm ed25519`              |
| `API_PUBLIQUE_CLE_PUBLIQUE` (PEM)                       | registre + chaque client (même valeur)      | `openssl pkey -in … -pubout`                      |
| `REGISTRE_SECRET`                                       | registre + chaque client (même valeur)      | `openssl rand -hex 24`                            |
| `UNLEASH_DB_PASSWORD`, `UNLEASH_API_TOKEN`              | registre (infra)                            | `-` en argument de `deploy-registre.sh` (openssl) |
| `ADMIN_MOT_DE_PASSE` (≥ 12 caractères)                  | 1er admin registre                          | génération forte, stockée au coffre               |
| `STRIPE_WEBHOOK_SECRET`, `SENTRY_DSN`, `DEEPL_API_KEY`… | optionnels                                  | dégradation silencieuse si absents (AGENTS.md)    |

### 1.5 Portes d'entrée (avant de taper quoi que ce soit)

- [ ] `docs/phase-5-deployment-checklist.md` validée à **100 %**, sign-offs complets.
- [ ] 3 cycles de migration à blanc verts sur clone staging (`scripts/test-migration.ts`).
- [ ] UAT signée (`docs/phase-4-uat-checklist.md`), aucune anomalie bloquante.
- [ ] Image buildée, scannée, taggée `v<version>-release` ; tag de repli préparé (§ 7.2).
- [ ] Rollback chronométré **< 5 min** sur staging.
- [ ] Équipe on-call briefée, runbooks accessibles, communication J-1 envoyée.

> Un seul critère **NO-GO** non levé = report du go-live (§ 6).

---

## 2. Étape 1 — Déploiement du registre central

### 2.1 Infra partagée (Traefik + Unleash + réseau `midaserp_web`)

```bash
cd /opt/midaserp
scripts/deploy-registre.sh midaserp.com admin@midaserp.com - - unleash.midaserp.com
```

- Les deux `-` génèrent `UNLEASH_DB_PASSWORD` et `UNLEASH_API_TOKEN` via openssl
  (**la valeur est affichée une fois** : la reporter dans le coffre et dans les `.env`
  des futurs conteneurs clients).
- Écrit `infra/.env` (chmod 600, conservé entre les relances), lance
  `docker compose -f infra/docker-compose.yml up -d --build`, puis health checks
  Traefik `:80`/`:443` et `https://<unleash-domaine>/api/admin/health`.
- Codes de sortie : `0` = OK · `1` = échec docker/santé · `2` = usage ou prérequis.
- **Crée le réseau `midaserp_web`** : obligatoire avant la surcouche (§ 2.3), qui le
  déclare `external: true`.
- Ouvrir ensuite `https://<unleash-domaine>` et changer immédiatement le mot de passe
  admin par défaut d'Unleash.

Relance manuelle équivalente : `docker compose -f infra/docker-compose.yml up -d`.

### 2.2 Génération de `infra/.env.registre`

Ce fichier est le **sur-ensemble** de `infra/.env` (mêmes valeurs `ACME_EMAIL` et
`UNLEASH_*`) + les variables applicatives du registre. Il alimente à la fois la
substitution `${…}` (`--env-file`) et les variables d'exécution de `app`/`migrate`
(`env_file`). `chmod 600`, jamais versionné.

```bash
cd /opt/midaserp
umask 077
set -a; . infra/.env; set +a          # ACME_EMAIL, UNLEASH_DB_PASSWORD,
                                      # UNLEASH_API_TOKEN, UNLEASH_DOMAINE
DB_PASSWORD="$(openssl rand -hex 24)"
SESSION_SECRET="$(openssl rand -hex 32)"
BREVO_QUOTA_CLE_INTERNE="$(openssl rand -hex 24)"
CLES_API_CLE_INTERNE="$(openssl rand -hex 24)"
REGISTRE_SECRET="$(openssl rand -hex 24)"
DOMAINE_RACINE="midaserp.com"
REGISTRE_DOMAINE="registre.${DOMAINE_RACINE}"

# Paire Ed25519 de l'API publique (clé privée : registre seul)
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
  # POSTGRES_* : le service « db » déclare POSTGRES_* en environment
  # (infra/docker-compose.registre.yml) ; ces lignes restent alignées avec
  # la base réellement créée, « midaserp » (POSTGRES_DB du service).
  printf 'POSTGRES_USER=midaserp\n'
  printf 'POSTGRES_PASSWORD=%s\n'      "$DB_PASSWORD"
  printf 'POSTGRES_DB=midaserp\n'
  printf 'DATABASE_URL=postgres://midaserp:%s@db:5432/midaserp\n' "$DB_PASSWORD"
  printf 'SESSION_SECRET=%s\n'        "$SESSION_SECRET"
  printf '\n# Clés internes du registre\n'
  printf 'BREVO_QUOTA_CLE_INTERNE=%s\n' "$BREVO_QUOTA_CLE_INTERNE"
  printf 'CLES_API_CLE_INTERNE=%s\n'    "$CLES_API_CLE_INTERNE"
  printf 'REGISTRE_SECRET=%s\n'         "$REGISTRE_SECRET"
  # PEM multi-lignes : valeur entre guillemets doubles (compose-go dotenv).
  printf 'API_PUBLIQUE_CLE_PRIVEE="%s"\n' "$(cat /root/cle-api-privee.pem)"
  printf 'API_PUBLIQUE_CLE_PUBLIQUE="%s"\n' "$(cat /root/cle-api-publique.pem)"
  printf '\n# Optionnels (absents = intégration inactive, jamais d erreur)\n'
  printf 'STRIPE_WEBHOOK_SECRET=\nSENTRY_DSN=\nNEXT_PUBLIC_SENTRY_DSN=\n'
} > infra/.env.registre
chmod 600 infra/.env.registre
rm -f /root/cle-api-privee.pem /root/cle-api-publique.pem   # clé privée : coffre only
```

Vérification (projet dédié `registre`, cf. encadré ci-dessous) :

```bash
docker compose -p registre --env-file infra/.env.registre \
  -f infra/docker-compose.registre.yml config >/dev/null && echo OK
```

> **Pourquoi un projet dédié (`-p registre`) et non une fusion avec le
> fichier de base ?** Combiner `-f infra/docker-compose.yml -f
infra/docker-compose.registre.yml` ferait entrer `traefik` et `unleash`
> dans le projet : Traefik réclamerait à nouveau les ports 80/443 déjà
> pris par l'instance du projet `infra` (échec « port is already
> allocated ») et la base `unleash-db` serait recréée à côté de la
> première. Le fichier de base n'a rien à redéployer — il tourne déjà
> depuis § 2.1 ; la surcouche ne déclare que `db`, `redis`, `migrate` et
> `app`, rejoints au réseau externe `midaserp_web` pour être routés par le
> Traefik existant. Le projet isolé respecte le modèle de
> `infra/.env.registre` tel quel.

### 2.3 Application registre (surcouche `infra/docker-compose.registre.yml`)

```bash
cd /opt/midaserp
docker compose -p registre --env-file infra/.env.registre \
  -f infra/docker-compose.registre.yml \
  up -d --build
```

Ordre assuré par les dépendances : `db` (healthy) → `redis` (healthy) → `migrate`
(`npm run db:migrate`, sortie 0) → `app`. Le build de `app` utilise la racine du dépôt
(`Dockerfile` racine, stage `runner`).

Vérifications :

```bash
docker compose -p registre --env-file infra/.env.registre \
  -f infra/docker-compose.registre.yml ps
curl -fsS https://registre.midaserp.com/api/health          # {"statut":"ok"}
docker compose -p registre --env-file infra/.env.registre \
  -f infra/docker-compose.registre.yml logs --tail=50 migrate
```

- `migrate` doit être `exited (0)` ; une erreur de migration = **stop**, ne pas continuer
  (critère NG-2, § 6). Vérifier le journal : `__drizzle_migrations` = fichiers `drizzle/`.
- Aucune erreur 5xx dans `logs app`, aucun secret affiché dans les logs.

### 2.4 Bootstrap de la base du registre (admin + grille tarifaire)

Depuis le clone du dépôt **sur l'hôte** (Node 22, base publiée en loopback
`127.0.0.1:5433`, cf. `infra/docker-compose.registre.yml`) :

```bash
cd /opt/midaserp && npm ci
set -a; . infra/.env.registre; set +a    # fournit DB_PASSWORD
# L'URL du fichier pointe vers le nom de service « db », résolu uniquement
# dans le réseau compose : la remplacer pour tout script lancé sur l'hôte.
export DATABASE_URL="postgres://midaserp:${DB_PASSWORD}@127.0.0.1:5433/midaserp"

ADMIN_EMAIL=admin@midaserp.com \
ADMIN_MOT_DE_PASSE='<≥ 12 caractères, au coffre>' \
  npm run db:creer-admin                 # rejouer = mise à jour du mot de passe

npm run db:seed                          # grille paliers_tarifs + compte Brevo Essentiel
```

Équipe MIDAS (optionnel, rôle non assignable via l'UI) :
`EDITEUR_EMAIL=… EDITEUR_MOT_DE_PASSE=… npm run db:creer-editeur`.

### 2.5 Checkpoint fin étape 1

- [ ] `https://registre.<domaine-racine>/api/health` → 200 `{"statut":"ok"}`.
- [ ] Certificat TLS valide sur `registre.` et `unleash.`.
- [ ] `docker compose … ps` : `app` healthy, `migrate` exited 0, `db`/`redis` healthy.
- [ ] Admin registre connecté, `db:seed` appliqué (20 paliers tarifaires — 5 segments × 4 paliers, cf. docs/mapping-segments.md).

---

## 3. Étape 2 — Provisionnement du premier client

1. **DNS d'abord** : `<sous-domaine>.<domaine-racine>` → IP du VPS (§ 1.2), sinon
   Let's Encrypt refuse de délivrer le certificat.
2. **Fiche client dans le registre** (tables `clients` + `abonnements`, aucune UI
   dédiée à ce jour → SQL depuis l'hôte ; le `CLIENT_ID` créé ici est repris à
   l'étape 3) :
   ```bash
   set -a; . infra/.env.registre; set +a
   CF="docker compose -p registre --env-file infra/.env.registre -f infra/docker-compose.registre.yml"
   CLIENT_ID=$($CF exec -T db psql -U midaserp -d midaserp -tA -c \
     "INSERT INTO clients (nom, type_structure, email) VALUES ('Association X', 'association', 'contact@association-x.fr') RETURNING id;")
   $CF exec -T db psql -U midaserp -d midaserp -c \
     "INSERT INTO abonnements (client_id, palier, statut, date_fin) VALUES ('$CLIENT_ID', 'essentiel', 'actif', now() + interval '1 year');"
   echo "CLIENT_ID=$CLIENT_ID"
   ```
   (`-tA` : UUID seul, sans en-tête — la variable `CLIENT_ID` reste dans la
   session ; la noter si le shell est relancé entre les étapes 2 et 3.)
   Sans abonnement, `/api/licence/verifier` renvoie 404 → le conteneur reste en repli
   non bloquant (D13), mais les options payantes ne suivent pas la souscription.
3. **Lancer le provisionnement** (conteneur + base dédiés, projet `client-<sous-domaine>`) :
   ```bash
   REGISTRE_URL="https://registre.midaserp.com" \
   CLIENT_ID="$CLIENT_ID" \
   CLES_API_CLE_INTERNE="$CLES_API_CLE_INTERNE" \
   API_PUBLIQUE_CLE_PUBLIQUE="$API_PUBLIQUE_CLE_PUBLIQUE" \
   REGISTRE_SECRET="$REGISTRE_SECRET" \
   PLAFOND_CONTACTS_EMAIL=150 PLAFOND_PAGES_PUBLIQUES=3 \
   scripts/provisionner-client.sh association-x '<db-password>' '<session-secret>' midaserp.com
   ```
   Variables de la session : `set -a; . infra/.env.registre` (étape 2) fournit les
   secrets, l'INSERT `RETURNING id` fournit `CLIENT_ID` (vérifier par
   `echo "$CLIENT_ID"` avant de lancer, le noter si le shell a été relancé).
   Le script exécute `docker compose -p client-association-x -f docker-compose.yml -f
docker-compose.prod.yml up -d --build` et rappelle les deux dernières étapes.
4. **Admin du client** : contrairement au registre (§ 2.4), la base client n'est
   **pas publiée sur l'hôte** — exécuter le script dans un conteneur éphémère
   rattaché au réseau du projet `client-<sous-domaine>` :
   ```bash
   cd /opt/midaserp
   docker run --rm --network "client-association-x_default" \
     -v "$PWD:/depot" -w /depot \
     -e DATABASE_URL='postgres://midaserp:<db-password>@db:5432/midaserp' \
     -e ADMIN_EMAIL="admin@association-x.fr" \
     -e ADMIN_MOT_DE_PASSE='<≥ 12 caractères, au coffre>' \
     node:22-alpine sh -c "npm ci --no-audit --no-fund && npm run db:creer-admin"
   ```
   `npm ci` installe les dépendances dans le montage (~1 min, réseau sortant
   requis) ; rejouer la commande met à jour le mot de passe.
5. **Vérifier le lien registre ↔ client** : sur le conteneur client,
   `GET /api/licence/verifier?clientId=<uuid>` avec l'en-tête requis
   `x-cle-interne` doit répondre 200 `{"statut":"actif", …}`
   (400 sans clientId, 404 si la fiche existe mais sans abonnement ;
   401 sans en-tête `x-cle-interne`).

---

## 4. Étape 3 — Smoke tests

Ordre imposé : **registre d'abord, ensuite client**. Prérequis `curl` + `jq`
(sinon exit 3). Sorties : `0` OK · `1` échec · `2` usage · `3` URL injoignable.
Seuil go-live : **0 échec** sur les deux suites.

```bash
cd /opt/midaserp

# 4.1 Registre central
./scripts/smoke-tests.sh https://registre.midaserp.com --registre \
  --junit /tmp/smoke-registre.xml
# couvre : Traefik (racine), Unleash /health, /api/licence/verifier (401),
#          /api/modules (401 sans session = RBAC), /api/store/modules (200)

# 4.2 Premier conteneur client (le sous-domaine est préfixé automatiquement)
./scripts/smoke-tests.sh https://midaserp.com --client association-x \
  --api-key '<jeton Bearer de l API publique>' \
  --junit /tmp/smoke-client.xml
# couvre : /api/health (200 + {"statut":"ok"}), login bidon (401), RBAC
#          /api/evenements (401), API publique (200 avec jeton / 401 sans),
#          store, webhook Stripe (400/500), clé push VAPID
```

Diagnostic en cas d'échec : rejouer avec `bash -x`, puis `docker compose … logs app`
du projet concerné ; un test `failed` = **No-Go** tant qu'il n'est pas levé (§ 6).
Conserver les rapports JUnit comme preuve (critère G-3).

---

## 5. Étape 4 — Bascule DNS + monitoring 30 minutes

1. **Bascule (J 03:00)** : basculer les enregistrements restants (ancien système /
   domaine racine) vers le VPS, purger les caches éventuels, lever le mode maintenance.
   ```bash
   dig +short registre.midaserp.com          # doit renvoyer l IP du VPS
   dig +short association-x.midaserp.com
   curl -fsS https://association-x.midaserp.com/api/health
   ```
2. **Monitoring intensif 30 min (J 03:15 → 03:45)**, à répéter toutes les 5 min :
   ```bash
   docker compose -p registre --env-file infra/.env.registre \
     -f infra/docker-compose.registre.yml ps
   docker stats --no-stream                 # CPU / RAM normaux, pas d explosion
   docker compose -p registre --env-file infra/.env.registre \
     -f infra/docker-compose.registre.yml logs --since 5m app 2>&1 \
     | grep -cE ' (ERROR|ERR) |"status":5[0-9][0-9]'
   curl -o /dev/null -s -w '%{http_code} %{time_total}s\n' https://registre.midaserp.com/api/health
   ./scripts/smoke-tests.sh https://midaserp.com --client association-x   # rejeu final
   ```
3. **Cibles** : 0 erreur 5xx · P95 < 200 ms (`scripts/test-performance.ts`, cibles
   P-001/P-003) · `/api/health` en 200 · alertes silencieuses · volumes/backup OK.
4. **Seuils d'escalade immédiate** = critères de rollback R-1 à R-7 (§ 7.1).
5. **J 04:00** : communication de fin de go-live (§ 9), puis passage en hypercare J+1.

---

## 6. Critères Go / No-Go

**Règle** : les 10 critères **GO** doivent être **100 %** satisfaits et prouvés ;
**un seul critère NO-GO suffit à reporter** la mise en production. Décision consignée
par écrit (canal `#go-live-<version>` + e-mail), signée COORD1 + Tech Lead.

### GO (tous obligatoires)

| #    | Critère                                                                  | Preuve                          | ✓   |
| ---- | ------------------------------------------------------------------------ | ------------------------------- | --- |
| G-1  | Checklist pré-déploiement 100 % (`docs/phase-5-deployment-checklist.md`) | sign-offs                       | ☐   |
| G-2  | 3 cycles de migration à blanc réussis sur clone                          | `scripts/test-migration.ts`     | ☐   |
| G-3  | Tests d'intégration verts sur staging                                    | `scripts/test-integration.ts`   | ☐   |
| G-4  | Tests de performance aux cibles (P-001, P-003)                           | `scripts/test-performance.ts`   | ☐   |
| G-5  | UAT finale signée                                                        | `docs/phase-4-uat-checklist.md` | ☐   |
| G-6  | Image `v<version>-release` buildée, scannée, taggée                      | artefacts CI + `docker images`  | ☐   |
| G-7  | Rollback testé **< 5 min** sur staging                                   | chronomètre, § 7.2              | ☐   |
| G-8  | Secrets injectés, TLS valide, DNS propagé                                | § 1.2–1.4, `openssl s_client`   | ☐   |
| G-9  | Équipe on-call briefée, runbooks accessibles                             | checklist briefing              | ☐   |
| G-10 | Communication J-1 envoyée                                                | copie e-mail/notification       | ☐   |

### NO-GO (un seul suffit)

| #    | Critère                                           | Action                          |
| ---- | ------------------------------------------------- | ------------------------------- |
| NG-1 | Item bloquant de checklist non résolu             | report, corriger, reprogrammer  |
| NG-2 | Échec de migration (1 des 3 cycles ou sur prod)   | analyser, corriger, recommencer |
| NG-3 | Test intégration/performance rouge                | debug + re-validation complète  |
| NG-4 | Anomalie bloquante UAT                            | retour dev, nouveau cycle UAT   |
| NG-5 | Image non conforme (CVE high, taille, build fail) | rebuild + re-scan               |
| NG-6 | Rollback > 5 min ou échoue                        | revoir procédure/infra          |
| NG-7 | Secret manquant, TLS invalide, DNS non propagé    | corriger l'infra                |
| NG-8 | Indisponibilité d'un rôle critique                | reprogrammer                    |
| NG-9 | Incident majeur en cours sur prod                 | résoudre d'abord                |

Smoke tests (§ 4) en échec = NG-3 tant qu'ils ne sont pas verts.

---

## 7. Rollback

### 7.1 Critères de déclenchement (détectés pendant § 5)

| #   | Critère                        | Seuil                                         |
| --- | ------------------------------ | --------------------------------------------- |
| R-1 | Taux d'erreur 5xx              | > 1 % sur 5 min                               |
| R-2 | Latence P95                    | > 500 ms sur 5 min                            |
| R-3 | `/api/health`                  | 3 échecs consécutifs (30 s)                   |
| R-4 | Migration échouée ou partielle | `__drizzle_migrations` ≠ journal              |
| R-5 | Fonctionnalité critique cassée | connexion, catalogue, commande, API publique  |
| R-6 | Perte / corruption de données  | toute anomalie DB                             |
| R-7 | Sécurité                       | brèche, secret exposé, CVE critique exploitée |

**Décision** : COORD1 + Tech Lead, **< 5 min** après détection. `R-6` ou `R-7` =
rollback DB immédiat (§ 7.3).

### 7.2 Rollback infrastructure — cible < 5 min (sans perte de données)

Préparation J-1 (chronométrée sur staging) : figer l'image en cours de service comme
repli, avant le build de la nouvelle version.

```bash
# J-1 (avant déploiement) : les images en service deviennent la solution
# de repli (tags lus par infra/docker-compose.registre.yml, ${REGISTRE_TAG})
docker tag registre-app:latest registre-app:rollback
docker tag registre-migrate:latest registre-migrate:rollback

# ── Déclenchement ──────────────────────────────────────────────
# 1. Couper le trafic (mode maintenance Traefik / page statique)        [~1 min]
# 2. Revenir aux images précédentes, SANS rebuild (REGISTRE_TAG=rollback)
cd /opt/midaserp && REGISTRE_TAG=rollback docker compose -p registre \
  --env-file infra/.env.registre \
  -f infra/docker-compose.registre.yml \
  up -d --no-build
# 3. Health checks + smoke tests                                       [~2 min]
curl -fsS https://registre.midaserp.com/api/health
./scripts/smoke-tests.sh https://registre.midaserp.com --registre
# 4. Rouvrir le trafic / rétablir le DNS s il a été basculé             [~1 min]
# 5. Communication : canal #go-live + statuspage + e-mail clients
```

Conteneurs clients : `scripts/arreter-client.sh <sous-domaine>` ou
`docker compose -p client-<sous-domaine> down` puis reprovisionnement de la version
précédente. **Total cible : < 5 min.**

### 7.3 Rollback avec base de données — cible < 20 min

À déclencher uniquement sur décision **COORD1 + DBA** (perte des écritures depuis le
snapshot). Le snapshot est pris au début de la fenêtre (J 02:02) :

```bash
cd /opt/midaserp
CF="docker compose -p registre --env-file infra/.env.registre -f infra/docker-compose.registre.yml"
mkdir -p /var/backups/midaserp

# 1. Snapshot pré-go-live (chaque déploiement)                          [~2 min]
$CF exec -T db pg_dump -U midaserp -Fc midaserp \
  > /var/backups/midaserp/registre-pre-go-live-$(date +%Y%m%d-%H%M).dump

# 2. Arrêt application + restauration (décision COORD1 + DBA)           [~10 min]
$CF stop app
$CF exec -T db pg_restore -U midaserp -d midaserp --clean --if-exists \
  < /var/backups/midaserp/registre-pre-go-live-<timestamp>.dump

# 3. Redémarrage version précédente : REGISTRE_TAG=rollback restaure AUSSI
#    l'image « migrate » — sans elle, une image « migrate » neuve ré-appliquerait
#    les migrations sur la base restaurée (§ 7.2, étapes 2 à 4)          [~5 min]
REGISTRE_TAG=rollback $CF up -d --no-build
curl -fsS https://registre.midaserp.com/api/health
./scripts/smoke-tests.sh https://registre.midaserp.com --registre
```

**Total cible : < 20 min** (détecter/décider 5 + exécution 3 + DB 10 + vérifs 2).
Communication dédiée : « Maintenance prolongée, retour version précédente, données
restaurées depuis le snapshot de 02:00. »

### 7.4 Après un rollback

1. **RCA (cause racine) sous 24 h**, blameless post-mortem (§ 10).
2. Correction + cycle de validation complet (checklist, tests, UAT si régression métier).
3. Re-programmation du go-live au **plus tôt J+2** après déploiement validé sur staging.
4. Communication clients : nouveau créneau, excuses, transparence.

---

## 8. Contacts d'urgence

À remplir avant J-1 et à afficher dans le canal `#go-live-<version>` :

| Rôle                                     | Nom | Téléphone | E-mail | Disponibilité go-live |
| ---------------------------------------- | --- | --------- | ------ | --------------------- |
| COORD1 (décision Go/No-Go, rollback)     |     |           |        | J-1 à J+1 H24         |
| Tech Lead / Architecte                   |     |           |        | J 01:30–04:30         |
| DevOps / Infra (Docker, DNS, TLS)        |     |           |        | J 01:30–04:30         |
| DBA (migrations, snapshot, restauration) |     |           |        | J 01:30–04:30         |
| QA (smoke tests)                         |     |           |        | J 01:30–04:30         |
| Support L1 (incidents utilisateurs)      |     |           |        | J+1 08:00–20:00       |
| Direction (escalade)                     |     |           |        | Sur escalade          |

**Escalade** : incident bloquant → Tech Lead (5 min) → COORD1 (décision rollback) →
Direction. Aucune décision de rollback DB sans COORD1 **et** DBA.

---

## 9. Communication

| Moment  | Canal                       | Destinataires               | Contenu                                                        | Resp.     |
| ------- | --------------------------- | --------------------------- | -------------------------------------------------------------- | --------- |
| J-7     | e-mail + Slack              | clients, support, direction | planning, fenêtre 02:00–04:00, impact (~2 h), contacts urgence | COORD1    |
| J-1     | e-mail + Slack              | clients, support            | rappel, confirmation fenêtre, lien statuspage                  | COORD1    |
| J 02:00 | `#go-live` + statuspage     | interne                     | **DÉBUT** fenêtre, mode maintenance activé                     | DevOps    |
| J 02:30 | `#go-live`                  | interne                     | migrations OK, app démarrée, smoke tests en cours              | Tech Lead |
| J 03:00 | `#go-live` + statuspage     | interne + clients           | **OUVERTURE** trafic / go-live validé (ou rollback déclenché)  | COORD1    |
| J 04:00 | e-mail + Slack + statuspage | clients, support, direction | **FIN**, résumé, prochaines étapes, contact support            | COORD1    |
| J+1     | `#go-live`                  | interne                     | bilan hypercare, incidents, métriques                          | Tech Lead |
| J+3     | e-mail + réunion            | stakeholders                | rex post-go-live, actions, planning vNext                      | COORD1    |

Modèle de message type (fin de fenêtre) : « Mise en production terminée à HH:MM —
registre et client `<x>` opérationnels, smoke tests verts, monitoring 30 min sans
anomalie. Support : <contact>. »

---

## 10. Post-mortem

**Délai** : RCA sous **24 h** après un rollback ou un incident de la fenêtre ; rex
complet à **J+3** (`docs/phase-5-go-live-plan.md` § 5.4 et planning J+3).

Template (blameless, faits > noms) :

1. **Résumé** — quoi, quand, durée d'impact, utilisateurs concernés.
2. **Chronologie** — heures UTC : détection → décision → exécution → retour nominal.
3. **Impact** — services touchés, données concernées (oui/non), communication envoyée.
4. **Cause racine** — les 5 pourquoi ; facteurs contributifs (procédure, outil, seuil).
5. **Ce qui a bien marché** — détection, runbook, outillage.
6. **Actions correctives** — owner + échéance, revues à J+7 ; items bloquants
   reportés dans la checklist de déploiement pour le prochain go-live.
7. **Mise à jour du runbook** — toute écart constaté est écrit ici avant la
   reprogrammation (minimum J+2 après correction validée sur staging).

---

## 11. Références

- `docs/phase-5-go-live-plan.md` — planning J-7 → J+7, rôles, Go/No-Go, rollback, communication
- `docs/phase-5-deployment-checklist.md` — checklist pré-déploiement (porte d'entrée)
- `docs/phase-6-deploiement-production.md` — livrables de phase, garde-fous
- `docs/architecture-registre-client.md` — pattern non bloquant D13 registre ↔ client
- `infra/docker-compose.yml` — Traefik + Unleash + réseau `midaserp_web` (étape 1)
- `infra/docker-compose.registre.yml` — application registre, db, redis, migrate
- `infra/README.md` — installation une fois par VPS, DNS avant provisionnement
- `scripts/deploy-registre.sh`, `scripts/provisionner-client.sh`, `scripts/smoke-tests.sh`
- `scripts/arreter-client.sh`, `scripts/purger-client.sh`, `scripts/sauvegarde-chiffree.sh`
- `README.md` (D12–D25, quotas par palier) · `AGENTS.md` (conventions, commandes)
- `docker-compose.monitoring.yml` — stack monitoring (Prometheus/Grafana/Alertmanager)
- `docs/runbooks/monitoring-deploiement.md` — déploiement, vérification, test alertes monitoring
