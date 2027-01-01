# Release Notes — MidasERP v1.0.0

> Corps de la GitHub Release `v1.0.0` — généré à partir des sources vérifiées (README.md, CHANGELOG.md [1.0.0], docs/rapport-livraison-v1.0.0.md, docs/livraison-checklist-operateur.md).

---

## 🎭 Highlights — ERP pour le spectacle vivant

MidasERP v1.0.0 est la première release stable de la plateforme de gestion pour structures culturelles (associations, entreprises, auto-entrepreneurs, comedy clubs, autres). Elle remplace l'architecture historique Google Sheets / Apps Script par une stack moderne **Next.js 16 + TypeScript strict + Drizzle ORM + PostgreSQL**, déployée en **conteneurs Docker isolés par client**.

### ✨ Nouveautés majeures

| Domaine | Livrable |
|---------|----------|
| **Architecture double déploiement** | Registre central unique (clients, abonnements, versions, tickets) + **1 conteneur + 1 Postgres dédié par client** (isolation infrastructurelle, zéro filtre `client_id` applicatif) |
| **5 segments × 4 paliers** | `association`, `entreprise`, `auto_entrepreneur`, `comedy_club`, `autre` × Essentiel/Pro/Entreprise/Gratuit = **20 paliers** (migration 0037, seed idempotent) |
| **RBAC 6 rôles** | `administrateur`, `gestionnaire`, `mc`, `artiste` (scopé ligne via `artiste_id`), `pilotage` (lecture seule KPI), `editeur` (équipe MIDAS, non assignable UI) |
| **Licence + Stripe 5 flux** | Vérification licence non bloquante (D13, cache + repli), Checkout Stripe billets/dons (2 routes + webhook idempotent `event.id`, anti-surréservation), renouvellement vitrine 5 € |
| **API publique Ed25519** | Jetons Bearer 1h, scopes fermés `table:droit`, vérification locale `clientId === CLIENT_ID`, rate-limit 120/30 req/min, OpenAPI 3.1 via `/api/public/docs` |
| **Ledger immuable (Vague 1)** | `audit_log` append-only HMAC, trigger anti-UPDATE/DELETE, verrouillage optimiste `version`, double-entry, idempotence généralisée (`idempotency_keys`), CSP strict + HSTS, SEPA pain.001/008 + Chorus Pro |
| **Craft UX** | `src/lib/texte-riche.ts` (échappement + markdown minimal), `barre-navigation.tsx` (filtrée par rôle), validation inline temps réel, raccourcis/modales/actions groupées (R22) — helpers UX recensés dans `src/lib/` (vérifié 2027-01-01) |
| **Monitoring & Ops** | `docker-compose.monitoring.yml` (Prometheus/Grafana/Alertmanager/Exporters), `loadtests/` k6 (vitrine p95<500ms, API p95<300ms, login p95<400ms), drill restauration documenté (<20 min), audit dépendances (0 high/critical) |
| **Documentation 9 étapes** | Formation (13 guides/tutos), Exploitation (3 runbooks), Mapping segments, Rapports métier, Checklist opérateur (clés réelles, VPS, grilles, accords gérant) |

---

## 🚀 Installation rapide (Démo locale)

```bash
# 1. Cloner & configurer
git clone https://github.com/EpitronX/MidasERP.git
cd MidasERP
cp .env.example .env
# Éditer .env : DB_PASSWORD, SESSION_SECRET (obligatoires)

# 2. Démarrer (Postgres → migrations → app)
docker compose up

# 3. Seed registre (grille 20 paliers + compte Brevo Essentiel)
npm run db:seed

# 4. Créer le premier administrateur
ADMIN_EMAIL=vous@exemple.fr ADMIN_MOT_DE_PASSE="motdepasse≥12car" \
  DATABASE_URL=postgres://midaserp:changeme@localhost:5432/midaserp \
  npm run db:creer-admin
```

> **Note** : `npm run db:seed` est idempotent (upsert paliers + réutilisation compte Brevo par nom). À lancer une fois par base neuve.

### Provisionner un client (VPS)

```bash
# Sur le VPS (Traefik + Unleash déjà démarrés via infra/)
scripts/provisionner-client.sh monclient "db-password" "session-secret" midaserp.com
# → démarre conteneur + Postgres dédié, applique migrations, expose https://monclient.midaserp.com (TLS auto)
```

---

## 🗄️ Migrations (drizzle 0000 → 0038)

| Migration | Description |
|-----------|-------------|
| 0000–0021 | Schéma initial (registre + 17 tables métier) |
| 0022 | Diffusion (plateformes paramétrables, lignes événement×plateforme) |
| 0023–0034 | Corrections, indexes, clés API, quotas, révocation, registry UTF-8 (**0033 absent**) |
| **0035** | `rate_limit_counters` — limiteur Postgres multi-instance (remplace Map mémoire) |
| **0036** | `jetons_emis` / `jetons_revokes` — révocation immédiate API publique (jti + exp, sync delta TTL 5 min + grâce 5 min) |
| **0037** | Segments 5 cibles + seed 20 paliers idempotent |
| **0038** | **Grand Livre Immuable** — `audit_log` append-only HMAC, trigger anti-UPDATE/DELETE, double-entry, verrouillage optimiste |

- **Chaîne intacte** : `check:migrations` PASS, snapshots `drizzle/meta/` à jour, journal cohérent.
- **Règle** : migrations additives uniquement, jamais modifiées après application.

---

## ⚠️ Known Limits (extrait vérifié — voir `docs/livraison-checklist-operateur.md`)

| Domaine | Limite | Impact |
|---------|--------|--------|
| **Clés réelles non testées** | Stripe, DeepL, Brevo, age/S3 absentes | Vérifier mode test avant go-live ; dégradation silencieuse si absentes |
| **Pagination/Recherche** | Absente sur listes (Événements, Contacts, etc.) | Acceptable volume association ; backlog QCM#2 |
| **Tests d'intégration** | Uniquement unitaires (**1417 tests, 127 fichiers** — vérifié 2027-01-01) | Détection régressions API/DB limitée ; Testcontainers approuvé QCM#2 |
| **Limiteur = Postgres** | `rate_limit_counters` (migration 0035), fail-open si DB indispo | Persistant, multi-instance, dégradation documentée |
| **Seed démo** | Crée admin démo — **interdit en prod** sans `DEMO_AUTORISER_PRODUCTION=true` | Usage local uniquement, base jetable (P1-1 résolue, commit 429fc76) |
| **Secrets central-only** | `BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` absents `docker-compose*.yml` | Injection hors Compose obligatoire (coffre/script init) |
| **Grilles 3 segments** | `auto_entrepreneur`, `comedy_club`, `autre` = réplique association (provisoire) | Validation métier requise (seed 20 paliers en place) |
| **Plafonds SAV** | Quotas par palier proposés, reset mensuel FAIT, validation opérateur pending | Attente arbitrage (`docs/sav-modele-operatoire.md` §3) |

---

## ✅ Checklist Opérateur (exclue du dénominateur R18 — validation requise avant livraison)

### 1. Clés réelles (intégrations optionnelles)
- [ ] Stripe : `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY`
- [ ] Brevo : `BREVO_QUOTA_CLE_INTERNE` (central), `BREVO_QUOTA_SECRET_CLIENT`
- [ ] DeepL : `DEEPL_AUTH_KEY`
- [ ] age/S3 : `AGE_KEY`, `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`

### 2. Grilles tarifaires — 3 segments (validation métier)
- [ ] `auto_entrepreneur` : Essentiel/Pro/Entreprise/Gratuit (réplique association)
- [ ] `comedy_club` : Essentiel/Pro/Entreprise/Gratuit (réplique association)
- [ ] `autre` : Essentiel/Pro/Entreprise/Gratuit (réplique association)
- [ ] `entreprise` : grilles définitives à confirmer

### 3. Plafonds SAV
- [ ] Essentiel : 10 tickets/mois, +5 burst, 48h SLA
- [ ] Pro : 50 tickets/mois, +20 burst, 24h SLA
- [ ] Entreprise : 200 tickets/mois, +100 burst, 8h SLA

### 4. Accord gérant Ça Geth'z (connecteurs externes)
- [ ] SIRET (INSEE) — API publique — ✅ non requis
- [ ] Banque (EBICS/PSD2) — ⬜ **OBLIGATOIRE**
- [ ] Paiement (Stripe) — ⬜ **OBLIGATOIRE**
- [ ] Signature (UniversalSign) — ⬜ **OBLIGATOIRE**
- [ ] WhatsApp (Meta) — ⬜ **OBLIGATOIRE**

### 5. Déploiement VPS
- [ ] Tag `v1.0.0` (semver)
- [ ] QA 5/5 sur HEAD committé (R14) — ✅ FAIT 2027-01-01
- [ ] Runbook à jour (`guide-administration.md`, `infra/`)
- [ ] Provisioning registre central + conteneur client type
- [ ] Smoke tests post-déploiement
- [ ] Drill restauration backup RÉEL sur VPS

---

## 📦 Artefacts de livraison

| Artefact | Description |
|----------|-------------|
| `docker-compose.demo.yml` | Environnement démo isolé (db, migrate, app, seed-demo, cron, placeholders secrets, DEMO_MODE) |
| `docs/guide-demo.md` | Runbook démo ≤3 clics/parcours (vitrine, inscription, don, admin) |
| `docs/runbooks/backup-restore-test.md` | Drill restauration pg_dump→container→pg_restore <20 min |
| `scripts/drill-restauration.mjs` | Automatisation cross-platform (mode manuel/Docker, exit codes) |
| `docker-compose.monitoring.yml` | Stack Prometheus/Grafana/Alertmanager/Exporters |
| `loadtests/` | k6 : vitrine, API publique, login + seuils go-live |
| `docs/formation/` | 13 guides/tutos (6 rôles + 6 métiers + FAQ) |
| `docs/sav-modele-operatoire.md` | Modèle SAV, quotas, auto-fermeture 7j, reset mensuel |

---

## 🔗 Références

- **README.md** — Décisions D12–D25, architecture, API publique, limites
- **CHANGELOG.md** — Historique [1.0.0] (2026-12-31) + [1.1.0] Unreleased
- **docs/rapport-livraison-v1.0.0.md** — Rapport complet 10 sections
- **docs/livraison-checklist-operateur.md** — Attentes opérateur (QCM #4)
- **docs/guide-livraison-demo.md** — Procédures déploiement consolidées
- **infra/README.md** — Installation VPS (Traefik + Unleash)
- **scripts/provisionner-client.sh** — Provisionnement client
- **scripts/smoke-tests.sh** — Suite tests automatisés (JUnit)

---

*MidasERP v1.0.0 — « Le spectacle continue, la gestion suit. »*
*Tag : `v1.0.0` — Branche : `main` — Commit : `afc34cc` (HEAD pushé 2027-01-01, vérifié 2027-01-01)*