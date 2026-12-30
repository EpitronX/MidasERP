# Runbook — Déploiement production MidasERP

Runbook opérationnel de mise en production : **étape 1** le registre central
(VPS, Traefik + application), **étape 2** le premier conteneur client, puis
validation, bascule et surveillance.

- **Public** : DevOps / Infra, Tech Lead, COORD1 (et DBA pour les migrations).
- **Règle** : exécuter les étapes dans l'ordre ; chaque étape a un critère
  de sortie à 100 % avant de passer à la suivante. Toute déviation est
  consignée dans le canal `#go-live-<version>`.
- **Références** :
  - `docs/phase-5-go-live-plan.md` — planning J-7→J+7, rôles, communication, rollback ;
  - `docs/phase-5-deployment-checklist.md` — checklist pré-déploiement (porte d'entrée go-live) ;
  - `docs/phase-6-deploiement-production.md` — livrables de phase ;
  - `infra/README.md` — installation de l'infrastructure partagée ;
  - `README.md` — architecture, décisions D12–D25, commandes.

---

## 0. Séquence résumée

| # | Étape | Commande clé | Critère de sortie | Durée cible |
|---|-------|--------------|-------------------|-------------|
| 0 | Pré-requis VPS (Docker, DNS, SSL, secrets) | — | Checklist §1.5 à 100 % | J-7 |
| 1 | Registre central (infra + app) | `scripts/deploy-registre.sh` puis `docker compose -f infra/docker-compose.registre.yml` | Health checks intégrés OK + `/api/health` 200 | 30–60 min |
| 2 | Premier client | `scripts/provisionner-client.sh` | `https://<sub>.<domaine>/api/health` 200 + admin créé | 30 min |
| 3 | Smoke tests | `scripts/smoke-tests.sh --registre` puis `--client` | **100 %** des tests OK (exit 0) | 10 min |
| 4 | Bascule DNS + monitoring 30 min | Bascule A/AAAA + surveillance | 0 erreur 5xx, P95 < 200 ms pendant 30 min | 45 min |

---

## 1. Pré-requis VPS

### 1.1 Matériel & logiciel

- VPS Linux x86_64, **2 vCPU / 4 Go RAM mini** (8 Go recommandés),
  SSD ≥ 40 Go, Ubuntu 22.04+/Debian 12+.
- **Docker Engine ≥ 24** + plugin **Compose v2** (`docker compose version`).
- Outils : `git`, `curl`, **`jq`** (requis par `scripts/smoke-tests.sh`),
  `openssl` (génération de secrets), `dig`/`nslookup` (vérification DNS).
- **Node 22** optionnel sur le VPS, uniquement pour les scripts
  d'exploitation (`npm run db:creer-admin`, `db:seed`) — cf. §2.3.
- Dépôt cloné sur le VPS (le build Docker part du contexte racine du dépôt).
- Pare-feu : **80/tcp et 443/tcp ouverts** (défi HTTP-01 Let's Encrypt et
  trafic), SSH restreint, **5432/tcp fermé** (la base du registre n'est
  exposée qu'en loopback sur 127.0.0.1:5433).

### 1.2 DNS

Enregistrements à créer **avant** l'étape qui en a besoin (TTL bas, ≤ 300 s,
pour une bascule rapide à l'étape 4) :

| Enregistrement | Type | Cible | Avant |
|----------------|------|-------|-------|
| `<domaine-racine>` (ex. `midaserp.com`) | A / AAAA | IP publique du VPS | Étape 1 |
| `registre.<domaine-racine>` | A / AAAA | IP publique du VPS | Étape 1 |
| `unleash.<domaine-racine>` | A / AAAA | IP publique du VPS | Étape 1 |
| `<sous-domaine>.<domaine-racine>` (client) | A / AAAA | IP publique du VPS | Étape 2 |
| `status.<domaine-racine>` (statuspage) | A / AAAA | IP publique du VPS | J-7 |

Vérification de propagation : `dig +short NS <domaine-racine>` puis
`dig +short A registre.<domaine-racine>` = IP du VPS. **Sans résolution DNS
correcte, Let's Encrypt refuse de délivrer le certificat** (HTTP-01) et le
health check « unleash » du script échoue (exit 1).

### 1.3 SSL / TLS

- ACME **HTTP-01** via le resolver `midaserp` de Traefik
  (`infra/docker-compose.yml`) : le port 80 doit être joignable depuis
  Internet, certificats stockés dans le volume `traefik_certs`.
- Redirection HTTP → HTTPS gérée par l'entrypoint `web`.
- Pas de certificat wildcard à prévoir : chaque domaine/sous-domaine obtient
  son certificat à son premier passage derrière Traefik.
- Vérification : `curl -sI https://registre.<domaine-racine>/ | grep -i sfcertificateauthority` (ou ouvrir le cadenas du navigateur).

### 1.4 Secrets

Aucun secret dans le code, dans les images ni dans git (`infra/.env*` et
`infra/.env.registre` sont ignorés par `.gitignore`, chmod 600).

| Secret | Usage | Génération |
|--------|-------|------------|
| `ACME_EMAIL` | Contact Let's Encrypt | Adresse équipe |
| `UNLEASH_DB_PASSWORD`, `UNLEASH_API_TOKEN` | Instance Unleash partagée | `scripts/deploy-registre.sh` : passer `-` → openssl auto |
| `REGISTRE_DB_PASSWORD` | Base Postgres du registre | `openssl rand -hex 24` |
| `SESSION_SECRET` | HMAC des sessions (12 h) | `openssl rand -base64 48` |
| `BREVO_QUOTA_CLE_INTERNE` | Réservation de quota Brevo (central-only) | `openssl rand -hex 24` |
| `CLES_API_CLE_INTERNE` | Gestion des clés de l'API publique | `openssl rand -hex 24` |
| `API_PUBLIQUE_CLE_PRIVEE` / `API_PUBLIQUE_CLE_PUBLIQUE` | Paire Ed25519 API publique (central-only / partout) | `openssl genpkey -algorithm ed25519` + `openssl pkey -pubout` |
| `REGISTRE_SECRET` | Secret partagé registre ↔ clients | `openssl rand -hex 24` |
| `STRIPE_WEBHOOK_SECRET` | Vérification des webhooks Stripe (central-only) | Dashboard Stripe |

### 1.5 Checklist pré-requis (100 % avant l'étape 1)

- [ ] Docker + plugin Compose installés (`docker compose version` = 0)
- [ ] `curl`, `jq`, `openssl`, `git` présents
- [ ] Pare-feu : 80/443 ouverts, 5432 fermé, SSH restreint
- [ ] DNS : `@`, `registre`, `unleash` résolvent vers le VPS (propagés)
- [ ] `ACME_EMAIL` validé ; test : `curl -sI http://<domaine-racine>/` répond
- [ ] Secrets §1.4 générés, consignés au coffre (pas dans git), `chmod 600`
- [ ] Dépôt cloné sur le VPS, branche/tag de release taggée (`v<version>-release`)
- [ ] Image de rollback préparée : `docker tag … :latest … :rollback` (§7.2)
- [ ] Checklist `docs/phase-5-deployment-checklist.md` validée à 100 % (G-1)
- [ ] Équipe on-call briefée, canal `#go-live-<version>` ouvert (G-9)

---

## 2. Étape 1 — Déploiement du registre central

### 2.1 Reverse-proxy + Unleash (`scripts/deploy-registre.sh`)

```bash
# Une fois par VPS. "-" = secret généré automatiquement via openssl
# (affiché une fois : le reporter dans infra/.env.registre, §2.2).
scripts/deploy-registre.sh <domaine-racine> <email-acme> - - \
  unleash.<domaine-racine>
# ex. : scripts/deploy-registre.sh midaserp.com admin@midaserp.com - - unleash.midaserp.com
```

- Le script lance `docker compose -f infra/docker-compose.yml up -d --build`
  (Traefik, Unleash, base Unleash), persiste `infra/.env` (chmod 600) puis
  exécute ses health checks : Traefik :80/:443 puis
  `https://unleash.…/api/admin/health`.
- **Codes de sortie** : `0` = OK · `1` = échec docker/santé · `2` =
  usage/prérequis invalide → corriger avant de continuer (aucune suite en 1 ou 2).
- Immédiatement après : ouvrir `https://<unleash-domaine>` et **changer le
  mot de passe admin par défaut d'Unleash**.

### 2.2 Application du registre (`infra/docker-compose.registre.yml`)

Le fichier `infra/.env.registre` (persisté par `scripts/deploy-registre.sh`;
modèle ci-dessous pour une création manuelle) porte les variables de
l'application du registre :

```ini
# --- Interpolation compose (labels Traefik + URL Postgres) ---
REGISTRE_DOMAINE=registre.midaserp.com
DOMAINE_RACINE=midaserp.com
REGISTRE_DB_PASSWORD=<openssl rand -hex 24>
# --- Runtime des conteneurs (env_file) ---
SESSION_SECRET=<openssl rand -base64 48>
UNLEASH_API_TOKEN=<reprise de infra/.env>
BREVO_QUOTA_CLE_INTERNE=<openssl rand -hex 24>
CLES_API_CLE_INTERNE=<openssl rand -hex 24>
API_PUBLIQUE_CLE_PRIVEE=<PEM Ed25519 (central-only)>
API_PUBLIQUE_CLE_PUBLIQUE=<clé publique correspondante>
REGISTRE_SECRET=<openssl rand -hex 24>
STRIPE_WEBHOOK_SECRET=<dashboard Stripe>
# Clés central-only / optionnelles complémentaires : cf. .env.example
```

Déploiement (depuis la racine du dépôt) :

```bash
docker compose -p registre --env-file infra/.env.registre \
  -f infra/docker-compose.registre.yml up -d --build
```

Le service `migrate` applique les migrations (`npm run db:migrate`) avant le
démarrage de `app` (dépendances : `migrate → db`, `app → db + redis +
migrate`). Le réseau `midaserp_web` étant **externe**, ce déploiement suppose
l'étape 2.1 déjà réalisée (il le crée).

Vérifications :

```bash
docker compose -p registre ps                      # tous les services healthy / exited 0 (migrate)
docker compose -p registre logs --tail=50 app      # pas d'erreur, 0 dépendance manquante
curl -fsS https://registre.<domaine-racine>/api/health        # {"statut":"ok"}
curl -s -o /dev/null -w '%{http_code}\n' \
  https://registre.<domaine-racine>/api/licence/verifier      # 400 (route vivante, valide son entrée)
curl -s -o /dev/null -w '%{http_code}\n' \
  https://registre.<domaine-racine>/api/modules               # 401 (filet RBAC en place)
```

### 2.3 Premier administrateur du registre

Aucune inscription publique : le premier admin est créé manuellement. La
base n'est exposée qu'en loopback (`127.0.0.1:5433` sur le VPS) :

```bash
# Sur le VPS, depuis le dépôt cloné (Node 22 requis) :
ADMIN_EMAIL=... ADMIN_MOT_DE_PASSE=... \
DATABASE_URL="postgres://midaserp:<REGISTRE_DB_PASSWORD>@127.0.0.1:5433/midaserp" \
npm run db:creer-admin          # mot de passe ≥ 12 caractères
```

Depuis un poste externe : tunnel SSH d'abord
(`ssh -L 5433:127.0.0.1:5433 <vps>`), puis la même commande en local.

**Critère de sortie étape 1** : health checks du script en 0, `/api/health`
200, admin connecté sur `https://registre.<domaine-racine>`.

---

## 3. Étape 2 — Provisionnement du premier client

1. **DNS d'abord** : enregistrement `<sous-domaine>.<domaine-racine>` → IP du
   VPS (déjà propagé), sinon l'ACME HTTP-01 échoue à la création du
   certificat du client.
2. Déterminer le `CLIENT_ID` du client (table `clients` du registre) et la
   clé interne partagée `CLES_API_CLE_INTERNE` (même valeur que le registre).
3. Provisionner (conteneur + base dédiés, routage Traefik par labels) :

```bash
REGISTRE_URL=https://registre.<domaine-racine> \
CLIENT_ID=<id-client> \
CLES_API_CLE_INTERNE=<valeur-registre> \
PLAFOND_CONTACTS_EMAIL=150 PLAFOND_PAGES_PUBLIQUES=3 \
  scripts/provisionner-client.sh <sous-domaine> \
    <db-password-client> <session-secret-client> <domaine-racine>
```

- Secrets du client : `openssl rand -hex 24` / `openssl rand -base64 48`
  (distincts de ceux du registre).
- Plafonds selon le palier (optionnels, cf. en-tête du script) ; variables
  optionnelles supplémentaires : `SENTRY_DSN`, `STRIPE_*`, `DEEPL_API_KEY`…
  — **dégradation silencieuse** si absentes (D13).
4. Premier admin du client : même procédure que §2.3
   (`ADMIN_EMAIL=… ADMIN_MOT_DE_PASSE=… DATABASE_URL=… npm run db:creer-admin`,
   mot de passe ≥ 12 caractères), avec le `DATABASE_URL` et le mot de passe
   propres au client — base du projet `client-<sous-domaine>`, joignable en
   loopback via `docker compose -p client-<sous-domaine> exec db psql` ou un
   tunnel SSH sur le port publié par le client.

**Critère de sortie étape 2** : `https://<sous-domaine>.<domaine-racine>/api/health`
200 (`{"statut":"ok"}`), login admin OK, certificat TLS valide.

---

## 4. Étape 3 — Smoke tests

Prérequis : `curl` + `jq` (sinon exit 3). Codes : `0` tout OK · `1` échec
de test · `2` usage · `3` prérequis/URL injoignable.

```bash
# 4.1 Registre central
./scripts/smoke-tests.sh https://<domaine-racine> --registre \
  --junit smoke-registre.xml

# 4.2 Conteneur client (le schéma https et le sous-domaine sont ajoutés)
./scripts/smoke-tests.sh https://<domaine-racine> --client <sous-domaine> \
  --api-key "pub_..." --junit smoke-client.xml
```

- **Registre** : Traefik racine, Unleash `/health`, `/api/licence/verifier`
  (400), RBAC `/api/modules` (401 sans session), store public (200).
- **Client** : `/api/health` (200 + `{"statut":"ok"}`), login (401 bidon),
  RBAC (401), API publique (200 avec clé / 401 sans), store (200), webhook
  Stripe (400/500), push VAPID (200 ou ignoré si non configuré).
- Seuil go-live : **exit 0 sur les deux commandes (100 %)**. Un test
  « ignoré » non configuré (ex. VAPID absent) est explicitement consigné.
- Rejouer les deux suites après chaque correctif pendant la fenêtre.

---

## 5. Étape 4 — Bascule DNS + monitoring 30 min

### 5.1 Bascule

1. Confirmer que les smoke tests §4 sont à 100 % sur l'IP du VPS.
2. Bascule DNS (si le domaine pointait sur l'ancienne infrastructure ;
   sinon cette étape ne fait que valider la propagation) : mettre à jour les
   enregistrements A/AAAA vers l'IP du VPS, TTL déjà bas (≤ 300 s).
3. Vérifier la résolution puis le HTTPS depuis l'extérieur :
   `dig +short A registre.<domaine-racine>` puis `curl -fsS https://registre.<domaine-racine>/api/health`.
4. Annoncer « OUVERTURE DU TRAFIC » dans `#go-live-<version>` + statuspage.

### 5.2 Monitoring intensif (30 min, obligation)

Pendant 30 minutes, toutes les 5 minutes :

```bash
docker compose -p registre ps                       # pas de Restarting, migrate exited 0
docker stats --no-stream                            # CPU/RAM stables, pas d'explosion
docker compose -p registre logs --since 5m app 2>&1 | grep -Ei 'error|5[0-9][0-9]' || true
curl -fsS https://registre.<domaine-racine>/api/health
curl -fsS https://<sous-domaine>.<domaine-racine>/api/health
```

Critères (tous doivent rester verts, sinon déclencher §7) :

| Indicateur | Seuil |
|------------|-------|
| Erreurs 5xx | **0** (alerte si > 1 % sur 5 min — R-1) |
| Latence P95 | **< 200 ms** (rollback si > 500 ms sur 5 min — R-2) |
| `/api/health` | 200 en continu (3 échecs = R-3) |
| CPU / RAM VPS | < 80 %, pas de fuite croissante |
| Certificats TLS | valides, pas de rééchec ACME |
| Alertes monitoring / GlitchTip | silencieuses |

À 30 min : consigner « go-live validé » ou déclencher le rollback. Puis
communication de fin de fenêtre (§8.2) et passage en hypercare J+1.

---

## 6. Critères Go / No-Go

**Règle : 100 % des critères GO validés, aucun critère NO-GO actif.**
Un seul NO-GO suffit à reporter (décision écrite, COORD1 + Tech Lead).

### GO (tous obligatoires — source : `docs/phase-5-go-live-plan.md` §3)

| # | Critère | Preuve |
|---|---------|--------|
| G-1 | Checklist pré-déploiement 100 % (`docs/phase-5-deployment-checklist.md`) | Sign-offs |
| G-2 | 3 cycles de migration à blanc réussis sur clone | `scripts/test-migration.ts` |
| G-3 | Tests d'intégration verts sur staging | `scripts/test-integration.ts` |
| G-4 | Tests performance atteints (P95 < 200 ms) | `scripts/test-performance.ts` |
| G-5 | UAT finale signée | `docs/phase-4-uat-checklist.md` |
| G-6 | Image `v<version>-release` buildée, scannée, pushée | Artefacts CI |
| G-7 | Rollback testé < 5 min sur staging | Chronométré (§7) |
| G-8 | Secrets injectés, TLS valide, DNS propagé | §1.5 |
| G-9 | On-call briefé, runbooks accessibles | Checklist briefing |
| G-10 | Communication clients envoyée (J-1) | Copie email |

### NO-GO (un seul suffit)

| # | Critère | Action |
|---|---------|--------|
| NG-1 | Item bloquant checklist non résolu | Report + correction |
| NG-2 | Échec d'un des 3 cycles de migration | Corriger, recommencer |
| NG-3 | Intégration/performance rouge sur staging | Fix + re-validation |
| NG-4 | Anomalie bloquante UAT | Retour dev + nouvel UAT |
| NG-5 | Image non conforme (CVE high, build fail) | Rebuild + re-scan |
| NG-6 | Rollback > 5 min ou échoue | Revoir procédure/infra |
| NG-7 | Secret manquant, TLS invalide, DNS non propagé | Infra + reproga |
| NG-8 | Équipe critique indisponible | Reprogrammer |
| NG-9 | Incident majeur en cours sur prod | Résoudre d'abord |

Checklist jour J (17 actions horodatées) : `docs/phase-5-go-live-plan.md` §6.

---

## 7. Rollback

### 7.1 Critères de déclenchement

5xx > 1 % / 5 min (R-1) · P95 > 500 ms / 5 min (R-2) · `/api/health` 3 échecs
consécutifs (R-3) · migration partielle, `__drizzle_migrations` ≠ journal
(R-4) · fonctionnalité critique cassée (R-5) · perte/corruption de données
(R-6) · faille ou secret exposé (R-7).
**Décision** : COORD1 + Tech Lead conjointement, **< 5 min** après détection.

### 7.2 Rollback infra — cible < 5 min (sans toucher à la base)

Précondition : en début de fenêtre, taguer l'image en service (30 s) :

```bash
docker tag registre-app:latest registre-app:rollback
docker tag registre-migrate:latest registre-migrate:rollback
```

Exécution :

```bash
# 1. Retour immédiat sur l'image précédente (aucun rebuild) — ~1 min
REGISTRE_TAG=rollback docker compose -p registre \
  --env-file infra/.env.registre \
  -f infra/docker-compose.registre.yml up -d

# 2. Vérification santé — ~1 min
curl -fsS https://registre.<domaine-racine>/api/health

# 3. Smoke tests critiques (§4) — ~3 min
./scripts/smoke-tests.sh https://<domaine-racine> --registre
```

Conteneur client : retour à la version connue-good du dépôt puis
re-provisionnement (couches Docker en cache, rebuild ≈ 3–5 min) :

```bash
git -C <dépôt> checkout <tag-release-précédent>
scripts/provisionner-client.sh <sous-domaine> <db-password> <session-secret> <domaine-racine>
curl -fsS https://<sous-domaine>.<domaine-racine>/api/health
./scripts/smoke-tests.sh https://<domaine-racine> --client <sous-domaine>
```

Si le rollback infra ne suffit pas (migration appliquée) → §7.3.

### 7.3 Rollback avec base de données — cible < 20 min

**Précondition obligatoire** (étape 2 de la checklist jour J) : snapshot
avant migrations :

```bash
docker exec registre-db-1 pg_dump -U midaserp -d midaserp -Fc \
  -f /tmp/pre-go-live.dump
docker cp registre-db-1:/tmp/pre-go-live.dump \
  /var/backups/midaserp/pre-go-live-<timestamp>.dump
```

Restauration (**perte des données écrites depuis le snapshot — décision
COORD1 + DBA uniquement**) :

```bash
# 1. Arrêt de l'application
docker compose -p registre --env-file infra/.env.registre \
  -f infra/docker-compose.registre.yml stop app migrate

# 2. Restauration — ≤ 10 min selon la taille
docker cp /var/backups/midaserp/pre-go-live-<timestamp>.dump \
  registre-db-1:/tmp/restore.dump
docker exec registre-db-1 pg_restore -U midaserp -d midaserp \
  --clean --if-exists /tmp/restore.dump

# 3. Redémarrage sur l'image précédente + vérifications
REGISTRE_TAG=rollback docker compose -p registre \
  --env-file infra/.env.registre \
  -f infra/docker-compose.registre.yml up -d
curl -fsS https://registre.<domaine-racine>/api/health
./scripts/smoke-tests.sh https://<domaine-racine> --registre

# 4. Communication : « Maintenance prolongée, retour version précédente,
#    données restaurées depuis <heure du snapshot>. »
```

### 7.4 Temps maximum & après rollback

| Phase | Temps max |
|-------|-----------|
| Détection → décision | 5 min |
| Rollback infra (Docker/image) | 3 min |
| Rollback DB (snapshot) | 10 min |
| **Total** | **< 5 min (infra seul, cible runbook) · < 20 min (avec DB)** |

Après : RCA blameless sous 24 h (§8.3), correction + re-validation complète,
reprogrammation go-live (≥ J+2 après correction sur staging), communication
clients avec le nouveau créneau.

---

## 8. Contacts, communication, post-mortem

### 8.1 Contacts d'urgence (à remplir avant J-1)

| Rôle | Nom | Téléphone | Email | Disponibilité go-live |
|------|-----|-----------|-------|----------------------|
| COORD1 (décision Go/No-Go, rollback) | | | | J-1 → J+1 H24 |
| Tech Lead | | | | J 01:30–04:30 |
| DevOps / Infra | | | | J 01:30–04:30 |
| DBA | | | | J 01:30–04:30 |
| Support L1 (triage incidents) | | | | J+1 08:00–20:00 |
| Direction (escalade) | | | | Sur escalade |
| Hébergeur VPS (ticket prioritaire) | | | | Sur escalade |

Canal : `#go-live-<version>` (Slack/Teams) + **appel vidéo permanent** pendant
la fenêtre ; statuspage `status.<domaine-racine>` tenue à jour en continu.

### 8.2 Communication (résumé — détail `docs/phase-5-go-live-plan.md` §4)

| Moment | Canal | Contenu | Resp. |
|--------|-------|---------|-------|
| J-7 | Email + Slack | Planning maintenance 02:00–04:00 UTC, impact (~2 h), contacts | COORD1 |
| J-1 | Email + Slack | Rappel, confirmation fenêtre, lien statuspage | COORD1 |
| J 02:00 | Slack + Statuspage | DÉBUT fenêtre, mode maintenance | DevOps |
| J 02:30 | Slack | Migrations OK, app démarrée, smoke tests en cours | Tech Lead |
| J 03:00 | Slack + Statuspage | OUVERTURE trafic / ou rollback déclenché | COORD1 |
| J 04:00 | Email + Slack + Statuspage | FIN go-live, résumé, contact support | COORD1 |
| J+3 | Email + réunion | Rex post-go-live, actions, planning vNext | COORD1 |

Fenêtre standard : **02:00–04:00 UTC, 2 h max** (au-delà → rollback).

### 8.3 Post-mortem

1. **< 24 h** après un incident ou un rollback : analyse de cause racine
   (RCA) *blameless*, consignée dans `docs/` (type `phase-…`).
2. Corrections priorisées + nouveau cycle complet (checklist, tests, UAT si
   régression métier).
3. **J+3** : revue post-go-live (rex) — métriques, incidents, actions
   d'amélioration, planning de la prochaine release.
4. **J+7** : clôture — documentation et runbooks mis à jour (ce fichier
   inclus), anomalie non bloquantes clôturées.

---

## 9. Références

- `docs/phase-5-go-live-plan.md` — planning, rôles, Go/No-Go, communication, rollback
- `docs/phase-5-deployment-checklist.md` — checklist pré-déploiement
- `docs/phase-4-uat-checklist.md` — PV de recette · `docs/phase-4-migration-tests.md` — 3 cycles à blanc
- `scripts/deploy-registre.sh` — infra partagée (Traefik + Unleash)
- `infra/docker-compose.registre.yml` — application/DB/Redis du registre
- `scripts/provisionner-client.sh` — conteneur + base d'un client
- `scripts/smoke-tests.sh` — validation post-déploiement (registre/client)
- `scripts/sauvegarde-chiffree.sh` — sauvegardes chiffrées quotidiennes
- `docker-compose.prod.yml` — surcouche client de production
- `README.md` (D12–D25, quotas, limites connues) · `AGENTS.md` (conventions)
