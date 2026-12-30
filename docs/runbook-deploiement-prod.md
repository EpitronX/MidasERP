# Runbook — Déploiement production (registre central + premier client)

> **Phase 6** — Document opérationnel d'exécution. S'appuie sur le plan de
> go-live (`docs/phase-5-go-live-plan.md`), la checklist pré-déploiement
> (`docs/phase-5-deployment-checklist.md`), les scripts `scripts/deploy-registre.sh`,
> `scripts/provisionner-client.sh`, `scripts/smoke-tests.sh` et la surcouche
> `infra/docker-compose.registre.yml`.
>
> **Public** : DevOps / Tech Lead / COORD1. **Fenêtre standard** :
> 02:00–04:00 UTC (durée max 2 h — au-delà, déclenchement du rollback).
> Code, commentaires et UI en français (cf. `AGENTS.md`).

## 0. Ordre des opérations (résumé)

| Étape | Action | Script / commande | Critère de sortie |
|-------|--------|-------------------|-------------------|
| **Pré-requis** | VPS, DNS, SSL, secrets, fichiers d'env | §1 | Checklist §1 cochée à 100 % |
| **Étape 1a** | Déploiement infra registre (Traefik + Unleash) | `scripts/deploy-registre.sh` | Exit 0, health checks OK |
| **Étape 1b** | Déploiement app registre (db, redis, migrate, app) | `docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml up -d --build` | `/api/health` 200, migrations au journal |
| **Étape 2** | Provisionnement premier client | `scripts/provisionner-client.sh` | `https://<client>.<racine>` joignable |
| **Étape 3** | Smoke tests registre puis client | `scripts/smoke-tests.sh --registre` puis `--client` | Exit 0 (0 échec) pour les deux |
| **Étape 4** | Bascule DNS + monitoring 30 min | §4 | 0 erreur 5xx, P95 < 200 ms |
| **Go/No-Go** | Décision consignée | §6 | Checklist 100 % + sign-offs |
| **Rollback** | Si critère R-1…R-7 déclenché | §7 | < 5 min (infra) / < 20 min (avec DB) |

> **Prérequis de phase** : `docs/phase-5-deployment-checklist.md` validée à
> **100 %**, sign-offs complets, gel de code (`v<version>-release` taggé J-1),
> image de rollback `v<version-1>-rollback` déjà taggée (cf. phase 5, J-1).

---

## 1. Pré-requis VPS

### 1.1 Système, Docker, accès

- [ ] Ubuntu 24.04 LTS (ou équivalent) sur VPS dédié/VM : **2 vCPU / 4 Go RAM min (8 Go recommandés)**, 40 Go de disque, **IP publique fixe**.
- [ ] Swap de 2 Go si RAM < 4 Go (build Docker `npm ci` + `next build` gourmands).
- [ ] Docker Engine + plugin **Compose v2** (`docker compose version`), `curl`, `jq` (requis par les smoke tests), `openssl`, `git`.
- [ ] Pare-feu : **80/tcp et 443/tcp ouverts** (défi HTTP-01 Let's Encrypt + trafic) ; 22/tcp restreint à des IP de confiance.
- [ ] Dépôt cloné sur le VPS (`/opt/midaserp` ou équivalent), branche/tag `v<version>-release`, `npm ci` non requis sur l'hôte (tout passe par Docker).
- [ ] Espace disque sauvegardes : `/var/backups/midaserp` (snapshots `pg_dump` pré-go-live) + sauvegarde chiffrée quotidienne configurée (`scripts/sauvegarde-chiffree.sh`, variables `SAUVEGARDE_*`, cf. README « Sauvegardes »).
- [ ] Monitoring actif (Prometheus/Grafana ou équivalent) : alertes `5xx > 1 %`, `P95 > 500 ms`, `CPU/RAM > 80 %`, health check en échec ; page de statut publique (`status.<racine>`).

### 1.2 DNS — enregistrements à créer **avant** tout déploiement (sinon l'ACME échoue, cf. `infra/README.md`)

| Sous-domaine | Type | Cible | Usage |
|---|---|---|---|
| `<racine>` (ex. `midaserp.com`) | A/AAAA | IP du VPS | Racine, redirection HTTPS |
| `registre.<racine>` | A/AAAA | IP du VPS | **App registre central** (label Traefik `Host()`) |
| `<UNLEASH_DOMAINE>` (ex. `flags.<racine>`) | A/AAAA | IP du VPS | Interface d'administration Unleash |
| `<sous-domaine>.<racine>` (1er client) | A/AAAA | IP du VPS | Conteneur client |
| `status.<racine>` (optionnel) | A/AAAA | hébergeur statuspage | Page de statut |

- [ ] TTL abaissé à **300 s** sur ces enregistrements (J-7) pour faciliter la bascule.
- [ ] Résolution vérifiée : `dig +short registre.<racine>` → IP du VPS.

### 1.3 SSL/TLS

- [ ] Traefik gère Let's Encrypt via le resolver `midaserp` (défi HTTP-01 sur l'entrypoint `web` :80, stockage `letsencrypt/acme.json`, cf. `infra/docker-compose.yml`) : **aucune gestion manuelle de certificats**, mais elle exige DNS résolu + :80 joignable.
- [ ] Redirection 80 → 443 active ; `acme.json` en 600.
- [ ] Vérification après déploiement : `curl -I https://registre.<racine>/` → 200/301/302 + certificat valide (A+ TLS).

### 1.4 Secrets — jamais dans le code, ni dans les images, ni dans git (`.env*` ignoré)

| Secret | Portée | Génération / source |
|---|---|---|
| `ACME_EMAIL` | VPS (infra) | Email contact Let's Encrypt |
| `UNLEASH_DB_PASSWORD`, `UNLEASH_API_TOKEN` | VPS | Générés par `scripts/deploy-registre.sh` si `-` passé |
| `POSTGRES_PASSWORD` (registre) | registre | `openssl rand -hex 24` |
| `SESSION_SECRET` (registre) | registre | `openssl rand -base64 48` |
| `BREVO_QUOTA_CLE_INTERNE` | **central uniquement** | Clé interne de quota Brevo |
| `CLES_API_CLE_INTERNE` | central **et** chaque client | `openssl rand -hex 24`, même valeur partout |
| `API_PUBLIQUE_CLE_PRIVEE` | **central uniquement** | `openssl genpkey -algorithm ed25519` (PEM) |
| `API_PUBLIQUE_CLE_PUBLIQUE` | central **et** chaque client | `openssl pkey -in <privée> -pubout` (PEM public) |
| `REGISTRE_SECRET` | central + clients | Secret partagé store/licence |
| `STRIPE_WEBHOOK_SECRET` | central (réception webhooks) | Dashboard Stripe (endpoint webhook) |
| Mot de passe DB + `SESSION_SECRET` du client | par client | Générés à la provision |

- [ ] Tous les fichiers d'env en `chmod 600` ; secrets transmis uniquement en variables d'environnement (jamais en argument de process visible : `ps`).
- [ ] `NEXT_PUBLIC_*` : **jamais** de secret (valeur publique embarquée dans le bundle).

### 1.5 Fichiers d'environnement

- [ ] **`infra/.env`** — généré/alimenté par `scripts/deploy-registre.sh` (ACME_EMAIL, UNLEASH_*). Ajouter si besoin `REGISTRE_DOMAINE=registre.<racine>` et `DOMAINE_RACINE=<racine>` (valeurs lues par l'interpolation des labels Traefik de la surcouche ; défauts : `registre.midaserp.com` / `midaserp.com`).
- [ ] **`infra/.env.registre`** — variables d'exécution de l'app registre (lu par `env_file` de `infra/docker-compose.registre.yml`, **ignoré par git**). Modèle (créer une fois, à l'aide du script §1.4) :

```bash
# infra/.env.registre — modèle (valeurs générées une fois, jamais commitées)
POSTGRES_USER=midaserp
POSTGRES_DB=midaserp
POSTGRES_PASSWORD=<openssl rand -hex 24>
# Cohérent avec POSTGRES_USER/PASSWORD/DB ci-dessus :
DATABASE_URL=postgres://midaserp:<même password>@db:5432/midaserp
SESSION_SECRET=<openssl rand -base64 48>

# Secrets centraux (cf. tableau §1.4)
BREVO_QUOTA_CLE_INTERNE=...
CLES_API_CLE_INTERNE=...
REGISTRE_SECRET=...
STRIPE_WEBHOOK_SECRET=...
# PEM multi-lignes : entourer de guillemets doubles (env_file compose)
API_PUBLIQUE_CLE_PRIVEE="-----BEGIN PRIVATE KEY-----
...
-----END PRIVATE KEY-----"

# Feature flags du registre : même jeton que infra/.env (déjà persisté par
# deploy-registre.sh ; le service unleash est joignable par son nom Docker)
UNLEASH_URL=http://unleash:4242/api/
UNLEASH_API_TOKEN=<valeur de UNLEASH_API_TOKEN dans infra/.env>

# Optionnel (dégradation silencieuse si absent, cf. AGENTS.md)
BREVO_CLE_API_TRANSACTIONNEL=
DEEPL_API_KEY=
SENTRY_DSN=
```

> **Note** : `scripts/deploy-registre.sh` génère `infra/.env` (infra +
> Unleash) ; `infra/.env.registre` (app registre) se crée manuellement une
> fois à partir du modèle ci-dessus, en reportant `UNLEASH_API_TOKEN`.

### 1.6 Prérequis de process (phase 5)

- [ ] `docs/phase-5-deployment-checklist.md` = **100 %** (sign-offs COORD1, Tech Lead, DBA, Sécurité).
- [ ] 3 cycles de migration à blanc réussis sur clone (`scripts/test-migration.ts`), tests d'intégration et de performance verts, UAT signée (G-1…G-5, cf. §6).
- [ ] Rollback chronométré < 5 min sur staging (G-7) ; image `v<version-1>-rollback` taggée.
- [ ] Équipe on-call briefée, runbooks accessibles (G-9) ; communication J-7 et J-1 envoyée (G-10, cf. §9).

---

## 2. Étape 1 — Déploiement du registre central

### 2a. Infra partagée (Traefik + Unleash) — `scripts/deploy-registre.sh`

```bash
cd /opt/midaserp
# 5 args : domaine-racine, email-acme, unleash-db-pwd, unleash-api-token,
# unleash-domaine ; "-" = secret généré via openssl (affiché une fois)
scripts/deploy-registre.sh midaserp.com admin@midaserp.com - - unleash.midaserp.com
```

- Le script valide les entrées, génère les secrets, écrit `infra/.env`,
  lance `docker compose -f infra/docker-compose.yml up -d --build` puis
  vérifie la santé : Traefik :80/:443, puis
  `https://<unleash-domaine>/api/admin/health`.
- Codes de sortie : `0` OK · `1` échec docker/santé · `2` usage/prérequis.
- **Exit 0 obligatoire** avant de continuer. Déjà à cette étape, le réseau
  `midaserp_web` est créé (requis par la surcouche, cf. avertissement
  réseau dans `infra/docker-compose.registre.yml`).
- [ ] Ouvrir `https://<unleash-domaine>` et **changer immédiatement le mot de passe admin par défaut** d'Unleash.

### 2b. App registre (db + redis + migrations + app) — surcouche `infra/docker-compose.registre.yml`

```bash
cd /opt/midaserp
# Vérifier d'abord le rendu (interpolation, labels) :
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml config

# Déploiement (build image standalone + migrations + démarrage) :
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml up -d --build

# Suivi de l'ordre : db (healthy) → migrate (completed) → app (healthy)
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml ps
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml logs -f migrate app
```

- Dépendances imposées : `migrate → db` (service healthy), `app → db + redis + migrate`.
- [ ] `migrate` se termine en code 0 ; journal `__drizzle_migrations` à jour (une migration appliquée ne se modifie jamais — uniquement des évolutions additives).
- [ ] Santé applicative : `curl -fsS https://registre.<racine>/api/health` → `200` + `{"statut":"ok"}`.
- [ ] Volumes présents : `registre_db_data`, `registre_redis_data` (`docker volume ls`).

### 2c. Premier administrateur du registre (si pas déjà créé)

```bash
ADMIN_EMAIL=admin@midaserp.com ADMIN_MOT_DE_PASSE='<≥12 caractères>' \
  DATABASE_URL='<DATABASE_URL de infra/.env.registre>' \
  npm run db:creer-admin   # rejouable : met à jour le mot de passe
```

---

## 3. Étape 2 — Provisionnement du premier client

1. [ ] **DNS d'abord** : enregistrement `<client>.<racine>` → IP du VPS (Let's Encrypt refuse HTTP-01 sans résolution, cf. `infra/README.md`).
2. [ ] Préparer les variables (cf. `.env.example` et le script) : `REGISTRE_URL=https://registre.<racine>`, `CLIENT_ID` (ligne du client dans la table `clients` du registre), `CLES_API_CLE_INTERNE`, `API_PUBLIQUE_CLE_PUBLIQUE`, plafonds du palier, DSN GlitchTip éventuels.

```bash
cd /opt/midaserp
# 3 args : sous-domaine, mot de passe DB, session secret ; 4e = domaine racine
# Optionnel : plafonds du palier (Essentiel : 150 contacts, 3 pages…)
REGISTRE_URL=https://registre.<racine> \
CLIENT_ID='<uuid client>' \
CLES_API_CLE_INTERNE='...' \
API_PUBLIQUE_CLE_PUBLIQUE='...' \
PLAFOND_CONTACTS_EMAIL=150 PLAFOND_PAGES_PUBLIQUES=3 \
  scripts/provisionner-client.sh asso-x '<db-password>' '<session-secret>' midaserp.com
```

- Le script lance `docker compose -p client-asso-x -f docker-compose.yml -f docker-compose.prod.yml up -d --build`
  (conteneur + Postgres dédiés, routage Traefik par labels sur `midaserp_web`).
- [ ] `https://asso-x.<racine>` répond (health check applicatif).
- [ ] Premier admin client : `ADMIN_EMAIL=… ADMIN_MOT_DE_PASSE=… DATABASE_URL=… npm run db:creer-admin`.
- [ ] Relevé des valeurs à transmettre au client (identifiants, clés API publiques) via canal sécurisé.

---

## 4. Étape 3 — Smoke tests (registre puis client)

Prérequis : `curl` + `jq` (sinon exit 3). Codes : `0` tout vert · `1` échec · `2` usage · `3` prérequis/URL injoignable.

```bash
cd /opt/midaserp
# 1) Registre central (traefik, unleash, licence/verifier, RBAC, store public)
./scripts/smoke-tests.sh https://registre.<racine> --registre
# Rapport archivé pour la preuve Go/No-Go :
./scripts/smoke-tests.sh https://registre.<racine> --registre --junit smoke-registre.xml

# 2) Premier conteneur client (health, auth, RBAC, API publique, store,
#    webhook Stripe, push VAPID) — avec la clé publique si dispo :
./scripts/smoke-tests.sh https://<racine> --client asso-x \
  --api-key "pub_…" --junit smoke-asso-x.xml
```

- **Critère** : les deux commandes sortent **0 échec** (les tests `skipped`
  sont explicites : endpoint protégé ou variable non configurée).
- Chaque requête : timeout 10 s, 3 tentatives (backoff 1 s / 2 s).
- Rejouer les deux suites **après** la bascule DNS (§5) : même critère.

---

## 5. Étape 4 — Basculement DNS + monitoring 30 min

### Bascule

1. [ ] J 02:00 — mode maintenance activé, snapshot DB (§7.3) déjà pris.
2. [ ] Ajuster les enregistrements A/AAAA (`<racine>`, `registre.<racine>`, `<client>.<racine>`) vers l'IP de la nouvelle instance si blue/green, ou confirmer l'IP si redéploiement sur place.
3. [ ] Propagation vérifiée depuis plusieurs résolveurs : `dig +short @1.1.1.1 registre.<racine>` et `@8.8.8.8` → IP attendue ; TTL 300 s = propagation ~5 min.
4. [ ] Rejouer les smoke tests §4 sur les deux cibles (exit 0).

### Monitoring intensif — 30 min

| Contrôle | Seuil / attendu | Outil |
|---|---|---|
| Erreurs 5xx | **0** (déclencheur rollback : > 1 % sur 5 min) | Monitoring / logs |
| Latence P95 | **< 200 ms** (rollback si > 500 ms sur 5 min) | Monitoring |
| `/api/health` | 200 en continu (3 échecs consécutifs = rollback) | Health check / LB |
| CPU / RAM / disque | < 80 %, pas de swap actif | `docker stats`, `htop` |
| Conteneurs | `migrate` exit 0, `app`/`db`/`redis` healthy, 0 restart en boucle | `docker compose … ps` |
| Logs | 0 stacktrace, 0 erreur de migration, 0 `ECONNREFUSED` DB | `docker compose … logs --since 30m` |
| Alertes | silencieuses (aucune alerte active) | Prometheus/Grafana |

- [ ] À J 03:45 : **0 écart** → communication d'ouverture/fin (§9), passage en hypercare J+1.
- [ ] Tout écart → §7 (rollback), décision COORD1 + Tech Lead en **< 5 min**.

---

## 6. Critères Go / No-Go — checklist 100 %

### GO — tous obligatoires (preuve exigée)

| # | Critère | Preuve |
|---|---------|--------|
| G-1 | `docs/phase-5-deployment-checklist.md` **100 %** validée | Sign-offs complets |
| G-2 | 3 cycles de migration à blanc réussis sur clone | Rapports `scripts/test-migration.ts` |
| G-3 | Tests d'intégration verts sur staging | `scripts/test-integration.ts` |
| G-4 | Tests de performance cibles atteintes (P95 < 200 ms) | `scripts/test-performance.ts` |
| G-5 | UAT finale signée | `docs/phase-4-uat-checklist.md` |
| G-6 | Image `v<version>-release` buildée, scannée, pushée | Artefacts CI (lint, test, build, audit) |
| G-7 | Rollback testé **< 5 min** sur staging | Chronomètre, documenté |
| G-8 | Secrets injectés, SSL valide, DNS propagé | Vérification §1.2–1.4 |
| G-9 | On-call briefé, runbooks accessibles | Checklist de briefing |
| G-10 | Communication J-7 et J-1 envoyée | Copie email/notification |

### NO-GO — un seul suffit

| # | Critère | Action |
|---|---------|--------|
| NG-1 | Item bloquant de la checklist non résolu | Corriger, reprogrammer |
| NG-2 | 1 des 3 cycles de migration échoue sur clone | Analyser/corriger, recommencer |
| NG-3 | Intégration/performance rouge sur staging | Fix + re-validation complète |
| NG-4 | Anomalie bloquante UAT non corrigée | Retour dev, nouveau cycle UAT |
| NG-5 | Image non conforme (CVE high, taille, build) | Rebuild + re-scan |
| NG-6 | Rollback > 5 min ou échec sur staging | Revoir procédure/infra |
| NG-7 | Secrets manquants, SSL invalide, DNS non propagé | Résoudre infra |
| NG-8 | Membre critique indisponible | Reprogrammer |
| NG-9 | Incident majeur en cours sur prod | Résoudre d'abord |

**Décision** : consignée par écrit (canal `#go-live-<version>` + email),
signée **COORD1 + Tech Lead**. Hors critères : smoke tests §4 en exit 0 sur
**les deux** cibles = condition non négociable d'ouverture du trafic.

---

## 7. Procédure de rollback

### 7.1 Déclenchement (décision < 5 min, COORD1 + Tech Lead conjointement)

| # | Critère | Seuil |
|---|---------|-------|
| R-1 | Taux d'erreur 5xx | > 1 % sur 5 min |
| R-2 | Latence P95 | > 500 ms sur 5 min |
| R-3 | `/api/health` | 3 échecs consécutifs (30 s) |
| R-4 | Migration échouée/partielle | `__drizzle_migrations` ≠ journal |
| R-5 | Fonctionnalité critique cassée | connexion, catalogue, commande, API publique |
| R-6 | Perte/corruption de données | toute anomalie DB |
| R-7 | Sécurité | brèche, secret exposé, CVE critique |

### 7.2 Rollback infra **< 5 min** (sans migration appliquée ni perte de données)

```bash
cd /opt/midaserp
# 1) Revenir au code/image précédente (taguée J-1)
git checkout v<version-1>-release        # ou v<version-1>-rollback

# 2) Registre : redémarrer l'app sur l'image précédente
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml up -d --build
#    (si blue/green : bascule Traefik/DNS vers l'instance verte précédente à
#     la place — « docker compose down » des nouveaux conteneurs uniquement)

# 3) Client concerné : idem sur son propre projet
docker compose -p client-<sub> -f docker-compose.yml -f docker-compose.prod.yml up -d --build
#    (ou scripts/arreter-client.sh si la cible doit être simplement arrêtée)

# 4) Vérifications (chronomètre : budget total 5 min)
curl -fsS https://registre.<racine>/api/health
./scripts/smoke-tests.sh https://registre.<racine> --registre
./scripts/smoke-tests.sh https://<racine> --client <sub>

# 5) Communication : canal #go-live + statuspage + email clients (§9)
```

### 7.3 Rollback avec DB **< 20 min** (migration appliquée — perte possible de données)

```bash
cd /opt/midaserp
# 1) Snapshot pré-go-live déjà pris au début de fenêtre (J 02:02) :
#    docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
#      exec -T db pg_dump -U midaserp -Fc midaserp > /var/backups/midaserp/pre-go-live-<timestamp>.dump
#    (pareil pour le projet client : -p client-<sub> … pg_dump -U midaserp -d midaserp)

# 2) Arrêt de l'app (ne PAS toucher aux volumes) :
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml stop app migrate

# 3) Restauration (ATTENTION : données depuis le snapshot perdues —
#    décision COORD1 + DBA uniquement) :
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml \
  exec -T db pg_restore -U midaserp -d midaserp --clean --if-exists \
  < /var/backups/midaserp/pre-go-live-<timestamp>.dump

# 4) Redémarrage image précédente + vérification intégrité :
docker compose -f infra/docker-compose.yml -f infra/docker-compose.registre.yml up -d
#    __drizzle_migrations doit correspondre au journal de la version restaurée

# 5) Health check + smoke tests (§7.2 étapes 4–5)
# 6) Communication spécifique : « Maintenance prolongée, retour version
#    précédente, données depuis 02:00 restaurées. »
```

### 7.4 Temps maximum autorisés

| Phase | Budget |
|---|---|
| Détection → décision | 5 min |
| Exécution rollback infra (Docker/DNS) | 3 min |
| Rollback DB (si nécessaire) | 10 min (snapshot) |
| **Total** | **< 5 min cible (infra pure)** · **< 20 min avec rollback DB** |

### 7.5 Après un rollback

1. **RCA (cause racine) sous 24 h** — post-mortem blameless (§10).
2. Correction + cycle de validation complet (checklist, tests, UAT si régression métier).
3. Replanification go-live : **minimum J+2** après correction déployée sur staging.
4. Communication clients : nouvel créneau, excuse, transparence.

---

## 8. Contacts d'urgence

| Rôle | Nom | Téléphone | Email | Disponibilité go-live |
|------|-----|-----------|-------|----------------------|
| COORD1 (décision Go/No-Go, rollback) | | | | J-1 à J+1 H24 |
| Tech Lead / Architecte | | | | J 01:30–04:30 |
| DevOps / Infra (Docker, DNS/SSL) | | | | J 01:30–04:30 |
| DBA (migrations, snapshot) | | | | J 01:30–04:30 |
| QA (smoke tests) | | | | J 01:30–04:30 |
| Support L1 (incidents utilisateurs) | | | | J+1 08:00–20:00 |
| Direction (escalade) | | | | Sur escalade |
| Hébergeur VPS (support) | | | | H24 (contrat) |
| Stripe / Brevo (intégrations) | | | | Jour ouvré |

**Escalade** : L1 (Support) → L2 (Tech Lead + DevOps) → L3 (COORD1 + Direction).
**Canal pendant la fenêtre** : Slack/Teams `#go-live-<version>` + appel vidéo permanent.

---

## 9. Communication

| Moment | Canal | Destinataires | Contenu | Resp. |
|--------|-------|---------------|---------|-------|
| J-7 | Email + Slack | Clients, support, direction | Planning maintenance 02:00–04:00 UTC, impact (~2 h), contacts urgence | COORD1 |
| J-1 | Email + Slack | Clients, support | Rappel, confirmation fenêtre, lien statuspage | COORD1 |
| J 02:00 | `#go-live` + Statuspage | Interne | **DÉBUT** fenêtre, mode maintenance activé | DevOps |
| J 02:30 | `#go-live` | Interne | Migrations OK, app démarrée, smoke tests en cours | Tech Lead |
| J 03:00 | `#go-live` + Statuspage | Interne + clients | **OUVERTURE** trafic, go-live validé (ou rollback déclenché) | COORD1 |
| J 04:00 | Email + Slack + Statuspage | Clients, support, direction | **FIN** : résumé, prochaines étapes, contact support | COORD1 |
| J+1 | `#go-live` | Interne | Bilan hypercare, incidents, métriques | Tech Lead |
| J+3 | Email + réunion | Tous stakeholders | Rex post-go-live, actions, planning vNext | COORD1 |

En cas de rollback : message dédié immédiat (statut + cause + prochaine
étape), puis nouvel créneau au plus tard à J+1.

---

## 10. Post-mortem (après go-live **ou** rollback)

- [ ] **RCA sous 24 h**, blameless (« qu'est-ce qui a permis la défaillance », jamais « qui ») : chronologie minute par minute (détection → décision → exécution), impact mesuré (durée, requêtes en erreur, données).
- [ ] Réunion **rex à J+3** (COORD1 + tous responsables) : ce qui a marché, ce qui a échoué, actions datées avec responsable.
- [ ] Corrections prioritaires : re-cycle complet (checklist → tests → UAT si régression métier) avant toute reprise de go-live (§7.5).
- [ ] Mise à jour de **ce runbook** et des checklists si la procédure réelle a dévié (runbook = source de vérité opérationnelle).
- [ ] Clôture officielle **J+7** (COORD1) : doc à jour, runbooks validés, prochaine release planifiée.

---

## 11. Références

- `docs/phase-5-go-live-plan.md` — planning J-7→J+7, rôles, Go/No-Go, rollback détaillés
- `docs/phase-5-deployment-checklist.md` — checklist pré-déploiement (porte d'entrée go-live)
- `docs/phase-6-deploiement-production.md` — livrables et garde-fous de phase
- `infra/README.md` — installation infra VPS, ordre DNS/provisionnement
- `infra/docker-compose.yml` / `infra/docker-compose.registre.yml` — infra partagée + app registre
- `scripts/deploy-registre.sh`, `scripts/provisionner-client.sh`, `scripts/smoke-tests.sh`, `scripts/arreter-client.sh`, `scripts/sauvegarde-chiffree.sh`
- `README.md` (décisions D12–D25, quotas) · `AGENTS.md` (conventions, commandes)
