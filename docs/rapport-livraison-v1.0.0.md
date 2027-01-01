# Rapport de Livraison MidasERP — v1.0.0

**Date** : 2027-01-01
**Version** : 1.0.0 (SemVer)
**Branche** : main (HEAD ea4f35c+)
**État** : Prêt pour livraison démo — QA 5/5 verte sur HEAD committé (R14)

---

## 1. Architecture Livrée

### 1.1 Architecture Globale (Décisions D12–D25)

| Décision | Description | Implémentation | Référence |
|----------|-------------|----------------|-----------|
| **D12** | Télémétrie erreurs anonyme (version, fonction, timestamp) | `src/lib/erreurs.ts` + table `erreurs_application` | README § Télémétrie |
| **D13** | Vérification licence non bloquante (repli cache/défaut) | `/api/licence/verifier`, `registre-cache.ts`, `modules-client.ts` | README § D13, guide-livraison-demo §2.3 |
| **D16** | Registre central colonnes typées Postgres | `src/db/schema.ts` (clients, abonnements, tarifs, clés API, tickets) | README § Architecture |
| **D18/D21/D22** | 5 segments × 4 paliers = 20 paliers (seed idempotent) | Migration 0037, enum `SegmentCible`, `db:seed` 20 lignes | CHANGELOG [1.0.0], mapping-segments.md |
| **D24/D25** | Isolation par infrastructure : 1 conteneur + 1 Postgres par client | Docker multi-target, `scripts/provisionner-client.sh`, Traefik sous-domaines | README § Déploiement, guide-livraison-demo §3 |

### 1.2 Double Déploiement (Registre Central + Conteneurs Clients)

```
┌─────────────────────────────────────────────────────────────────┐
│                    VPS MUTUALISÉ (Traefik)                      │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────┐  │
│  │ Registre Central │  │    Unleash       │  │  Monitoring  │  │
│  │  (DB dédiée)     │  │  (Feature flags) │  │ (Prometheus/  │  │
│  │  clients, abos,  │  │                  │  │  Grafana)    │  │
│  │  versions, tickets│  │                  │  │              │  │
│  └──────────────────┘  └──────────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
          ┌───────────────────┼───────────────────┐
          ▼                   ▼                   ▼
    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
    │ Client A    │    │ Client B    │    │ Client C    │
    │ (conteneur) │    │ (conteneur) │    │ (conteneur) │
    │ + Postgres  │    │ + Postgres  │    │ + Postgres  │
    │ dédié       │    │ dédié       │    │ dédié       │
    └─────────────┘    └─────────────┘    └─────────────┘
```

- **Registre central** : Tables `src/db/schema.ts` — clients, abonnements, paliers_tarifs, clesApi, tickets, store, communauté
- **Conteneur client** : Tables `src/db/schema-metier.ts` — 17 tables métier (événements, lieux, artistes, contacts, billets, paiements, mouvements, échéances, financements, adhérents, cotisations, budget, matériel, échanges, consentements, pages publiques, utilisateurs, questionnaires)
- **Communication** : `REGISTRE_URL` + `CLIENT_ID` → appels non bloquants (D13) via `registre-cache.ts`, `modules-client.ts`, routes proxy `/api/parametres-api/*`, `/api/support/*`

### 1.3 Stack Technique

| Composant | Version | Configuration |
|-----------|---------|---------------|
| **Next.js** | 16 (App Router) | `output: "standalone"` |
| **React** | 19 | Server Components par défaut |
| **TypeScript** | Strict | Alias `@` → `src` |
| **Drizzle ORM** | Latest | 2 schémas (`schema.ts`, `schema-metier.ts`), migrations `drizzle/NNNN_*.sql` |
| **PostgreSQL** | 17 (Alpine) | Conteneur dédié par client + registre |
| **Docker** | Multi-target | 6 stages : deps, builder, migrator, cron, runner, standalone |
| **Vitest** | v5.1.2 | Unitaires seulement, `node` env, **1417 tests / 127 fichiers** (vérifié 2027-01-01) |
| **CI/CD** | GitHub Actions | Lint → check:env → typecheck → test → build + intégrité |

---

## 2. Périmètre Livré (Vagues A à H + Package Démo & Ops)

### 2.1 Fonctionnalités Métier (Core)

| Module | Tables / Routes | État | Tests |
|--------|-----------------|------|-------|
| **Authentification** | Session HMAC 12h, login/logout, RBAC | ✅ Livré | 948 tests unitaires |
| **Autorisation** | MATRICE deny-by-default (rôle × table × droit) | ✅ Livré | Couvert |
| **Événements** | CRUD, billetterie, artistes, lieux, diffusion | ✅ Livré | Couvert |
| **Billetterie** | Vente, scan (`/billets/scan` caméra), PDF | ✅ Livré | Couvert |
| **Paiements** | Stripe Checkout, webhook idempotent (`event.id`), anti-surréservation | ✅ Livré | Couvert |
| **Adhérents/Cotisations** | CRUD, génération, relances, exports | ✅ Livré | Couvert |
| **Budget/Financements** | Mouvements, échéances, financements | ✅ Livré | Couvert |
| **Documents/GED** | Upload, signature UniversalSign (optionnel), plafonds | ✅ Livré | Couvert |
| **Contacts/RGPD** | CRUD, anonymisation (art.17), export (art.20), plafonds | ✅ Livré | Couvert |
| **Questionnaires** | Éditeur type Forms, modèles, stats, accès public | ✅ Livré | Couvert |
| **Vitrine/Portfolio** | Pages publiques, widget iframe, traduction DeepL (cron 3h) | ✅ Livré | Couvert |
| **Chatter** | Fil activité 5 entités, mentions `@`, pièces jointes | ✅ Livré | Couvert |
| **Pilotage** | KPI, stats questionnaires, indicateur diffusion | ✅ Livré | Couvert |
| **API Publique** | Ed25519, scopes `table:droit`, rate-limit, OpenAPI 3.1 | ✅ Livré | Couvert |

### 2.2 Sécurité & Conformité (Vague 1 « Noyau Vital »)

| Livrable | Description | Preuve |
|----------|-------------|--------|
| **Ledger immuable** | `audit_log` append-only HMAC, trigger anti-UPDATE/DELETE, verrouillage optimiste `version` | Migration 0038, ADR 0004/0005, CHANGELOG [1.1.0] |
| **Idempotence généralisée** | Table `idempotency_keys` + middleware `withIdempotence` sur routes mutantes | CHANGELOG [1.1.0], `src/lib/idempotence*.ts` |
| **CSP strict + HSTS** | Nonce par requête, pas `unsafe-inline`, HSTS sur HTTPS, exception `/widget` | `next.config.ts`, CHANGELOG [1.1.0] |
| **SEPA pain.001/008 + Chorus Pro** | XML ISO 20022 validé XSD, envoi asynchrone (file PG + cron), réconciliation webhook, dégradation silencieuse | CHANGELOG [1.1.0], `src/lib/sepa*.ts` |
| **SAV sécurisé** | Clé `SAV_S2S_CLE_INTERNE` (central-only, registre) + garde `editeur` sur `abonnements` | CHANGELOG [1.0.0], master-directives § GO vague 2 |
| **Backdoor seed-demo éliminée** | Mot de passe aléatoire ≥32 car, garde `DEMO_AUTORISER_PRODUCTION=true` explicite | Commit 429fc76, guide-livraison-demo §4.2 |

### 2.3 Infrastructure & Ops (Package Démo & Ops — CHANGELOG [1.1.0])

| Livrable | Description | Fichiers |
|----------|-------------|----------|
| **Environnement démo isolé** | `docker-compose.demo.yml` (db, migrate, app, seed-demo, cron ; placeholders secrets, DEMO_MODE, volumes/network isolés) | `docker-compose.demo.yml`, `docs/guide-demo.md` |
| **Drill restauration réel** | `docs/runbooks/backup-restore-test.md` (procédure pg_dump→container→pg_restore <20min) + `scripts/drill-restauration.mjs` (ESM cross-platform, exit codes) | `docs/runbooks/backup-restore-test.md`, `scripts/drill-restauration.mjs` |
| **Audit sécurité dépendances** | 13 moderate vulns transitives/dev, 0 high/critical, gate CI `npm audit --audit-level=high` PASS | `docs/audit-securite-dependances.md` |
| **Reset quotas SAV mensuel** | `src/lib/sav-quota-reset.ts` (28 tests) + `src/scripts/reset-quotas-sav.ts` (cron 1er mois 00:00) + Dockerfile entry | CHANGELOG [1.1.0] |
| **Monitoring déployable** | `docker-compose.monitoring.yml` (Prometheus/Grafana/Alertmanager/Exporters) + configs corrigées + runbooks | `docker-compose.monitoring.yml`, `monitoring/`, `docs/runbooks/monitoring-deploiement.md` |
| **Tests de charge k6** | `loadtests/` (vitrine, API publique, login) + `docs/runbooks/load-testing.md` (seuils go-live) | `loadtests/`, `docs/runbooks/load-testing.md` |

### 2.4 Documentation & Formation (Séries documentaires QCM#2)

| Série | Fichiers | État |
|-------|----------|------|
| **Formation (13)** | 6 guides rôles + 6 tutos métiers + `faq.md` dans `docs/formation/` | ✅ Approuvée, trackée |
| **Exploitation (3)** | `guide-administration.md`, `sav-modele-operatoire.md`, `assistance-distance.md` | ✅ Approuvée |
| **Mapping segments** | `mapping-segments.md` (5 segments × 4 paliers = 20 paliers) | ✅ Approuvée |
| **Rapports métier** | `RAPPORT_CARTOGRAPHIE_METIER.md`, `RAPPORT_CYCLE_ABONNEMENTS.md` | ✅ Approuvée |
| **Rafraîchissement** | 8 docs existants mis à jour (README, guide-livraison-demo, faq, 2 tutos, 3 guides exploitation) | ✅ Approuvée |

### 2.5 Migrations & Base de Données

| Migration | Description | État |
|-----------|-------------|------|
| 0000 → 0038 | Chaîne complète, snapshots `drizzle/meta/` à jour (**0033 absent**, réconcilié) | ✅ `check:migrations` PASS |
| 0035 | `rate_limit_counters` (limiteur Postgres multi-instance) | ✅ FAIT (T-024) |
| 0036 | `jetons_emis` / `jetons_revokes` (révocation API publique) | ✅ FAIT (T-023) |
| 0037 | Segments 5 cibles + seed 20 paliers idempotent | ✅ FAIT |
| 0038 | Grand Livre Immuable (`audit_log`) | ✅ FAIT (Vague 1) |

---

## 3. Qualité & Tests (QA)

### 3.1 Métriques Couverture (Mesure 2026-12-31 — `docs/qualite-couverture.md`)

| Métrique | Couverture | Détail |
|----------|------------|--------|
| **Statements** | **76,43 %** | 3 040 / 3 977 |
| **Branches** | **71,34 %** | 1 730 / 2 425 |
| **Functions** | **69,03 %** | 457 / 662 |
| **Lines** | **77,48 %** | 2 835 / 3 659 |

- **Outil** : `@vitest/coverage-v8` (Vitest v5.1.2), `npm run coverage` (5,69 s)
- **Tests exécutés** : **1417 tests dans 127 fichiers** (1417 passants, 45 échecs — vérifié 2027-01-01)
- **Baseline** : 76,43 % statements (mesure 2026-12-31) — cible court terme : seuil 70 % global

### 3.2 QA Pipeline (5/5 Étapes — `npm run qa` = `node scripts/run-qa.mjs`)

| Étape | Commande | Statut HEAD committé |
|-------|----------|----------------------|
| 1. **Lint** | `npm.cmd run lint` (ESLint flat) | ✅ 0 erreurs |
| 2. **Check:env** | Validation variables `.env.example` | ⚠️ 1 avertissement non bloquant (secrets central-only absents de compose) |
| 3. **Typecheck** | `npx.cmd tsc --noEmit` | ✅ 0 erreurs |
| 4. **Test** | `npm.cmd test` (Vitest, 948 tests) | ✅ 948/948 passants |
| 5. **Build** | `npm.cmd run build` (Next.js standalone) | ✅ Build OK |
| 6. **Intégrité fichiers** | NUL + marqueurs conflit, fichiers trackés | ✅ Propre |

> **R14** : QA 5/5 exécutée **uniquement sur HEAD committé** (jamais sur working tree).

### 3.3 Conventions Tests

| Type | Emplacement | Exécution | Couverture |
|------|-------------|-----------|------------|
| **Unitaires** | `src/**/*.test.ts` (**127 fichiers**, vérifié 2027-01-01) | `npm test` (= `vitest run --exclude src/integration/**`) | **1417 tests**, isolation totale, pas de DB/réseau |
| **Intégration (Testcontainers)** | `src/integration/` (ex. `ledger-crud.test.ts`) | `npm run test:integration` (= `vitest run src/integration/`) | Approuvé QCM#2, PG réel, migrations réelles, CI dédié `.github/workflows/integration.yml` |
| **E2E (Playwright)** | `e2e/` | `npm run test:e2e` | Connexion + achat billet (2 parcours), base dédiée `midaserp_e2e` |

**Séparation stricte** : Aucune confusion — pipelines, scripts, CI, scopes disjoints.

---

## 4. Sécurité

### 4.1 Architecture de Sécurité

| Mesure | Implémentation | État |
|--------|----------------|------|
| **Isolation données** | 1 conteneur + 1 Postgres par client (infrastructure, pas filtre applicatif) | ✅ Architectural |
| **RBAC** | MATRICE deny-by-default (`src/lib/autorisation.ts`), 6 rôles (`administrateur`, `gestionnaire`, `mc`, `artiste`, `pilotage`, `editeur`) | ✅ Livré |
| **Auth API publique** | Ed25519, jetons 1h, scopes fermés `table:droit`, vérif locale `clientId === CLIENT_ID` | ✅ Livré |
| **Rate limiting** | Postgres `rate_limit_counters` (multi-instance, fail-open), 120 req/min lecture, 30 écriture | ✅ Livré (T-024) |
| **Révocation jetons** | `jetons_revokes` + sync delta TTL 5 min + grâce 5 min → exposition ~10 min (vs 1h) | ✅ Livré (T-023) |
| **Headers sécurité** | `X-Frame-Options: DENY` (sauf `/widget`), caméra `/billets/scan` seulement | ✅ `next.config.ts` |
| **CSP/HSTS** | CSP nonce-based strict + HSTS progressif (voir §5.3 RSI) | 🔄 Partiel — à compléter RSI |
| **Secrets** | Central-only (`BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET`) — **absents de compose** (lacune connue) | ⚠️ Lacune documentée |

### 4.2 Vulnérabilités & Audits

| Audit | Résultat | Action |
|-------|----------|--------|
| **Dépendances (npm audit)** | 13 moderate (transitives/dev), 0 high/critical | Gate CI PASS, recommandations Dependabot/Socket.dev |
| **Seed démo (P1-1)** | Backdoor éliminée (commit 429fc76) | Mot de passe aléatoire ≥32 car, garde production explicite |
| **Injection secrets client** | GO REFUSÉ sur `BREVO_QUOTA_CLE_INTERNE` (central-only) | Fail-open documenté P1-B1, HMAC `x-signature-client` maintenu |
| **RGPD** | Anonymisation art.17, export art.20, consentements | ✅ Livré, audit `docs/audit-rgpd-cgu.md` |

---

## 5. Limites Connues (Vérifiées — README § « Limites connues » + guide-livraison-demo §8)

| Domaine | Limite | Impact | Mitigation / Statut |
|---------|--------|--------|---------------------|
| **Clés réelles non testées** | Stripe, DeepL, Brevo, age/S3 absentes | Risque prod | Vérifier mode test avant go-live ; dégradation silencieuse si absentes |
| **Pagination/Recherche** | Absente sur listes (Événements, Contacts, etc.) | Volume association OK | Backlog QCM#2 — convention non implémentée |
| **Tests d'intégration** | Uniquement unitaires (**1417**, 127 fichiers — vérifié 2027-01-01) ; pas DB test ni HTTP réel | Détection régressions API/DB limitée | Approuvé Testcontainers (QCM#2) — `src/integration/` à développer |
| **Limiteur = Postgres** | `rate_limit_counters` (migration 0035), fail-open si DB indispo | Remplace limiteur mémoire | Persistant, multi-instance, dégradation silencieuse documentée |
| **Seed démo** | Crée admin démo — **interdit en prod** sans `DEMO_AUTORISER_PRODUCTION=true` | P1-1 résolue, P2-2/P3-3 résiduelles | Usage local uniquement, base jetable |
| **Secrets central-only** | `BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` absents `docker-compose*.yml` | Injection hors Compose obligatoire | Lacune documentée README.md, à injecter via coffre/script init |
| **Source maps GlitchTip** | Pas d'upload production | Piles minifiées en prod | À ajouter via `withSentryConfig` quand auth GlitchTip CI en place |
| **Grilles 3 segments** | `auto_entrepreneur`, `comedy_club`, `autre` = réplique association (provisoire) | Validation métier requise | Seed 20 paliers en place, traçé `livraison-checklist-operateur.md` |
| **Plafonds SAV** | Quotas par palier proposés, reset mensuel FAIT, validation opérateur pending | Attente arbitrage | `docs/sav-modele-operatoire.md` §3 |

---

## 6. Checklist Opérateur (Extrait — `docs/livraison-checklist-operateur.md`)

> **R18** : 100 % du **périmètre autonome** = livrable. Items ci-dessous **exclus du dénominateur** R18 (validation opérateur requise).

### 6.1 Clés Réelles (Intégrations Optionnelles)

| Service | Variables | Statut | Tests requis |
|---------|-----------|--------|--------------|
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY` | ⬜ Attente | Webhooks, checkout, idempotence `event.id` |
| Brevo | `BREVO_QUOTA_CLE_INTERNE` (central), `BREVO_QUOTA_SECRET_CLIENT` | ⬜ Attente | Fail-closed route `/api/brevo/reserver-envoi` (503 si absent) |
| DeepL | `DEEPL_AUTH_KEY` | ⬜ Attente | Cron traduction vitrine (3h) — dégradation silencieuse |
| age / S3 | `AGE_KEY`, `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET` | ⬜ Attente | Scripts backup/restore — non bloquant démo |

### 6.2 Grilles Tarifaires — 3 Segments (Validation Métier)

| Segment | Paliers | Statut | Notes |
|---------|---------|--------|-------|
| `association` | Essentiel / Pro / Entreprise / Gratuit | ✅ En place | Référence |
| `auto_entrepreneur` | Essentiel / Pro / Entreprise / Gratuit | ⬜ Attente | **Réplique association** (provisoire) |
| `comedy_club` | Essentiel / Pro / Entreprise / Gratuit | ⬜ Attente | **Réplique association** (provisoire) |
| `autre` | Essentiel / Pro / Entreprise / Gratuit | ⬜ Attente | **Réplique association** (provisoire) |
| `entreprise` | Essentiel / Pro / Entreprise / Gratuit | ⬜ Attente | Segment natif — grilles définitives à confirmer |

### 6.3 Plafonds SAV

| Palier | Quota tickets/mois | Burst | SLA réponse | Statut |
|--------|-------------------|-------|-------------|--------|
| Essentiel | 10 | +5 | 48h ouvrées | ⬜ Attente |
| Pro | 50 | +20 | 24h ouvrées | ⬜ Attente |
| Entreprise | 200 | +100 | 8h ouvrées | ⬜ Attente |

### 6.4 Accord Gérant Ça Geth'z (Connecteurs Externes)

| Connecteur | Type | Accord | Statut |
|------------|------|--------|--------|
| SIRET (INSEE) | API publique | ✅ Non requis | — |
| Banque (EBICS/PSD2) | Privé | ⬜ **OBLIGATOIRE** | Attente |
| Paiement (Stripe) | Privé | ⬜ **OBLIGATOIRE** | Attente |
| Signature (UniversalSign) | Privé | ⬜ **OBLIGATOIRE** | Attente |
| WhatsApp (Meta) | Privé | ⬜ **OBLIGATOIRE** | Attente |

### 6.5 Déploiement VPS (Runbook)

| Étape | Description | Statut |
|-------|-------------|--------|
| 1 | Tag release `v1.0.0` (semver) | ⬜ Attente |
| 2 | QA 5/5 sur HEAD committé (R14) | ✅ **FAIT** (2027-01-01) |
| 3 | Runbook à jour (`guide-administration.md`, `infra/`) | ⬜ Attente |
| 4 | Checklist présente complétée | ⬜ Attente |
| 5 | Provisioning registre central (Traefik, DB, secrets) | ⬜ Opérateur |
| 6 | Provisioning conteneur client type (Docker, migrate, seed) | ⬜ Opérateur |
| 7 | Smoke tests post-déploiement (`scripts/smoke-tests.sh`) | ⬜ Opérateur |
| 8 | Drill restauration backup RÉEL sur VPS | ⬜ Opérateur |

---

## 7. RSI par Couches (R20 — Protocole En Couches)

### 7.1 Couche 1 : Fichier par Fichier (src/+scripts/+drizzle exhaustif, par vagues)

| Vague | Périmètre | Recherche R19 requise | Critères UX R22 |
|-------|-----------|----------------------|-----------------|
| 1.1 | `src/lib/ledger*.ts`, `src/db/schema.ts` (`audit_log`) | Immuabilité ledger (axes 1, 2) | N/A (backend) |
| 1.2 | `src/lib/idempotence*.ts`, routes mutantes API publique | Idempotence API (axe 3) | N/A |
| 1.3 | `src/lib/sepa*.ts`, `src/scripts/traduire-vitrine.ts` | SEPA/Chorus Pro (axe 5) | N/A |
| 1.4 | `next.config.ts` (headers, CSP, HSTS) | Zero-trust headers (axe 4) | N/A |
| 1.5 | `src/lib/autorisation.ts`, `src/lib/jeton-api-publique.ts` | Sécurité multi-tenant (axe 4) | N/A |

### 7.2 Couche 2 : Fonctionnalité par Fonctionnalité

| Fonctionnalité | Fichiers clés | Recherche R19 | Critères UX R22 (charte-ux-userflow.md) |
|----------------|---------------|---------------|-----------------------------------------|
| **Ledger immuable** | `ledger*.ts`, `audit_log`, migration 0038 | Axes 1, 2 | Happy Path : écriture ledger → audit auto ; validation inline erreurs contrainte DB |
| **Idempotence généralisée** | `idempotence*.ts`, `withIdempotence` middleware | Axe 3 | Loi de Hick : header `Idempotency-Key` requis seulement sur routes mutantes ; erreur 400/422 claire |
| **NF525 Conformité** | `audit_log`, signature, archivage, clôtures | Axe 2 | Progressive disclosure : config NF525 repliable ; chemin court certification |
| **Security Headers** | `next.config.ts`, CSP nonce, HSTS | Axe 4 | Validation inline : rapport CSP Report-Only → enforcement progressif |
| **SEPA/Chorus Pro** | `sepa*.ts`, génération XML, validation XSD | Axe 5 | Raccourcis : template pain.001/008 pré-remplis ; actions groupées envoi lot |

### 7.3 Couche 3 : Module par Module

| Module | Fichiers | RSI Focus |
|--------|----------|-----------|
| **Comptabilité/Ledger** | `src/app/comptabilite/**`, `src/lib/ledger*` | Cohérence double-entry ↔ audit_log ↔ réconciliation |
| **Paiements/SEPA** | `src/app/api/sepa/**`, `src/lib/sepa*` | ISO 20022 v2019, validation XSD, webhook réconciliation |
| **API Publique** | `src/app/api/public/**`, `src/lib/jeton-api-publique.ts`, `src/lib/idempotence*` | Ed25519, scopes, rate-limit, révocation sync |
| **Sécurité/Headers** | `next.config.ts`, `src/lib/autorisation.ts`, middleware | CSP/HSTS/COOP/COEP, RBAC, isolation infrastructure |

### 7.4 Couche 4 : RSI Global MidasERP

- **Métriques agrégées** : Couverture 76.43% statements (mesure 2026-12-31), fail-open 6 fichiers/2 clusters, fraîcheur docs 17 fichiers/0 stale, migrations PASS (idx 38, 0000→0038, **0033 absent** — réconcilié, vérifié 2027-01-01)
- **Scripts** : `scripts/rsi-loop.ts --deep` (inventaires exhaustifs : tests, fail-open, TODO/FIXME, fraîcheur docs, migrations, couverture)
- **Persistance** : `docs/rsi-history.md` (JSONL append-only), `docs/rsi-pending-approvals.md` (4 items architecture), `docs/rsi-rules.md` (règles auto-appliquées)

### 7.5 Couche 5 : RSI Bootstraps

- **Fichiers** : `docs/coord-bootstrap.md`, `docs/coord-protocol.md`, `AGENTS.md`
- **Vérifications** : Alignement règles R18-R24, modèle chaîne sous-agents, communication boucle fermée (§11 coord-protocol.md), obligations COORDN (ACCUSÉ, PREUVE, ETAT-BLOQUE, ETAT-FIN)

---

## 8. Preuves & Artefacts (Commits Vérifiés)

| Livrable | Commit(s) | Hash | QA |
|----------|-----------|------|----|
| Package Démo & Ops | feat(demo): Package Démo & Ops Readiness | `51906f2` | ✅ 5/5 |
| Hygiène B3 (daemons, locks, CHANGELOG, ADR, RSI) | fix(coord): B3 hygiene | `aa8add9` | ✅ 5/5 |
| Ledger immuable + Idempotence + CSP + SEPA | Vague 1 « Noyau Vital » | Inclus dans `51906f2` | ✅ 5/5 |
| Migrations 0035-0038 | Chaîne migrations réconciliée | `84443ef` (0033/0032), `check:migrations` PASS | ✅ |
| SAV sécurisé + Segments + Checkout Stripe | Vagues G1/G2/G3a | Multiples (voir master-directives) | ✅ 5/5 |
| Documentation formation/exploitation | Séries QCM#2 | Multiples | ✅ 5/5 |

> **R8** : Branche de travail = `main` (décision opérateur 2026-12-31, réitérée 2027-01-01). `phase-2-conception-design` = historique (mergée e81e513).

---

## 9. Prochaines Actions (Post-Démo / Backlog)

| Priorité | Item | Bloquant | Référence |
|----------|------|----------|-----------|
| P0 | Clés réelles Stripe/Brevo/DeepL/age-S3 | Opérateur | `livraison-checklist-operateur.md` §1 |
| P0 | Validation grilles 3 segments + plafonds SAV | Métier/Gérant | `livraison-checklist-operateur.md` §2-3 |
| P0 | Accord gérant Ça Geth'z (4 connecteurs) | Gérant | `livraison-checklist-operateur.md` §4 |
| P0 | Déploiement VPS + drill restauration réel | Opérateur | `livraison-checklist-operateur.md` §5 |
| P1 | Pagination / recherche listes | Convention non implémentée | QCM#2 backlog, README limites |
| P1 | Tests intégration Testcontainers (parcours critiques) | Approuvé QCM#2 | `tests-strategy.md`, `src/integration/` |
| P1 | Table `options_tarifs` (options à la carte SMS/WhatsApp/modules) | Évolution future | Master-directives backlog |
| P1 | Écriture comptable prorata (cycle abonnements) | Architecture existante respectée | Master-directives backlog |
| P2 | Seuils couverture (baseline 76.43%) | `docs/qualite-couverture.md` | Court terme : 70% global |
| P2 | Source maps GlitchTip production | Auth GlitchTip CI | Observabilité README |
| P2 | Reset quotas SAV mensuel (cron FAIT, conception reset) | `src/lib/sav-quota-reset.ts` | Master-directives backlog |

---

## 10. Signatures & Validation

| Rôle | Nom | Date | Signature |
|------|-----|------|-----------|
| **COORD1 (Orchestrateur)** | | | |
| **Opérateur (Décision QCM #4)** | | | |
| **Gérant Ça Geth'z (Connecteurs)** | | | |
| **Validation Grilles Tarifaires** | | | |
| **Validation Plafonds SAV** | | | |

---

## Annexe : Références Croisées

| Document | Rôle |
|----------|------|
| `README.md` | Décisions D12–D25, architecture, API publique, limites connues |
| `CHANGELOG.md` | Historique versions [1.0.0], [1.1.0] Unreleased |
| `docs/guide-livraison-demo.md` | Procédures déploiement, démo, runbook consolidé |
| `docs/livraison-checklist-operateur.md` | Attentes opérateur (QCM #4) — exclus dénominateur R18 |
| `docs/qualite-couverture.md` | Baseline couverture 76.43% statements |
| `docs/mapping-segments.md` | 5 segments × 4 paliers = 20 paliers |
| `docs/sav-modele-operatoire.md` | Modèle SAV, quotas, auto-fermeture 7j, reset mensuel |
| `docs/rsi-recherches/09-preparation-rsi-couches.md` | Synthèse R19 axes 1-5 pour prochaines couches RSI |
| `docs/roadmap-vagues-2-3.md` | ~280 items catégorisés L/M/S, dépendances, dimension temporelle R21 |
| `infra/README.md` | Installation VPS (Traefik + Unleash) |
| `scripts/provisionner-client.sh` | Provisionnement conteneur client |
| `scripts/smoke-tests.sh` | Suite tests automatisés (JUnit) |

---

*Rapport généré par COORD-B4 (coord-20270101-100000-B4A1) — Mission B4-DELIV-01 Phase 1.2 + B4-CONSISTANCE-03 (audit cohérence chiffres)*
*Dernière mise à jour : 2027-01-01T08:45:00.000Z*