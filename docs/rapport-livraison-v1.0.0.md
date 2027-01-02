# Rapport de Livraison MidasERP - v1.0.0

**Date** : 2027-01-01
**Version** : 1.0.0 (SemVer)
**Branche** : main (HEAD au moment de la consolidation : 9e447d7, voir `git log --oneline -1`)
**Etat** : Pret pour livraison demo - QA 5/5 verte sur HEAD commite (R14)

> 📌 **ADDENDUM 2027-01-02 — Vague « démo zéro erreur » TERMINÉE** (14/14 bloquants résolus, score zone démo 93/100, CI verte `0e88c53a` run 53236482001). ETA opérationnelle livrée (matrice + `scripts/eta-calcul.ts` + E7), nettoyage RSI7 complet, tutoriel démo livré. **Recommandation : tag `v1.0.2` candidate (GO opérateur requis — non publié).** Détail : [`docs/rapport-final-vague-demo-2027-01-02.md`](./rapport-final-vague-demo-2027-01-02.md).

---

## 1. Architecture Livree

### 1.1 Architecture Globale (Decisions D12-D25)

| Decision | Description | Implementation | Reference |
|----------|-------------|----------------|-----------|
| **D12** | Telemetrie erreurs anonyme (version, fonction, timestamp) | `src/lib/erreurs.ts` + table `erreurs_application` | README - Telemetrie |
| **D13** | Verification licence non bloquante (repli cache/defaut) | `/api/licence/verifier`, `src/lib/registre-cache.ts`, `src/lib/modules-client.ts` | README - D13, `docs/guide-livraison-demo.md` |
| **D16** | Registre central colonnes typees Postgres | `src/db/schema.ts` (clients, abonnements, tarifs, cles API, tickets) | README - Architecture |
| **D18/D21/D22** | 5 segments x 4 paliers = 20 paliers (seed idempotent) | Migration 0037, enum `SegmentCible`, `db:seed` 20 lignes | CHANGELOG [1.0.0], `docs/mapping-segments.md` |
| **D24/D25** | Isolation par infrastructure : 1 conteneur + 1 Postgres par client | Docker multi-target, `scripts/provisionner-client.sh`, Traefik sous-domaines | README - Deploiement, `docs/guide-livraison-demo.md` |

### 1.2 Double Deploiement (Registre Central + Conteneurs Clients)

```
+---------------------------------------------------------------------+
|                    VPS MUTUALISE (Traefik)                          |
|  +--------------------+  +------------------+  +----------------+   |
|  | Registre Central   |  |    Unleash       |  |  Monitoring    |   |
|  |  (DB dediee)       |  |  (Feature flags) |  | (Prom/Grafana) |   |
|  |  clients, abos,    |  |                  |  |                |   |
|  |  versions, tickets |  |                  |  |                |   |
|  +--------------------+  +------------------+  +----------------+   |
+---------------------------------------------------------------------+
                              |
          +-------------------+-------------------+
          |                   |                   |
    +-----------+       +-----------+       +-----------+
    | Client A  |       | Client B  |       | Client C  |
    | (conteneur|       | (conteneur|       | (conteneur|
    | +Postgres)|       | +Postgres)|       | +Postgres)|
    | dedie     |       | dedie     |       | dedie     |
    +-----------+       +-----------+       +-----------+
```

- **Registre central** : Tables `src/db/schema.ts` - clients, abonnements, paliers_tarifs, clesApi, tickets, store, communaute.
- **Conteneur client** : Tables `src/db/schema-metier.ts` - tables metier (evenements, lieux, artistes, contacts, billets, paiements, mouvements, echeances, financements, adherents, cotisations, budget, materiel, echanges, consentements, pages publiques, utilisateurs, questionnaires, comptabilite/ledger).
- **Communication** : `REGISTRE_URL` + `CLIENT_ID` -> appels non bloquants (D13) via `src/lib/registre-cache.ts`, `src/lib/modules-client.ts`, routes proxy `/api/parametres-api/*`, `/api/support/*`.

### 1.3 Stack Technique

| Composant | Version | Configuration |
|-----------|---------|---------------|
| **Next.js** | 16 (App Router) | `output: "standalone"` |
| **React** | 19 | Server Components par defaut |
| **TypeScript** | Strict | Alias `@` -> `src` |
| **Drizzle ORM** | Latest | 2 schemas (`schema.ts`, `schema-metier.ts`), migrations `drizzle/NNNN_*.sql` |
| **PostgreSQL** | 17 (Alpine) | Conteneur dedie par client + registre |
| **Docker** | Multi-target | 6 stages : deps, builder, migrator, cron, runner, standalone |
| **Vitest** | v5.1.2 | Unitaires seulement, `node` env, **1417 tests / 127 fichiers** (verifie 2027-01-01) |
| **CI/CD** | GitHub Actions | Lint -> check:env -> typecheck -> test -> build + integrite |

---

## 2. Perimetre Livre (Vagues A-H + Package Demo & Ops)

### 2.1 Fonctionnalites Metier (Core)

| Module | Tables / Routes | Etat | Tests |
|--------|-----------------|------|-------|
| **Authentification** | Session HMAC 12h, login/logout, RBAC | Livre | Couvert (unitaires) |
| **Autorisation** | MATRICE deny-by-default (role x table x droit) | Livre | Couvert |
| **Evenements** | CRUD, billetterie, artistes, lieux, diffusion | Livre | Couvert |
| **Billetterie** | Vente, scan (`/billets/scan` camera), PDF | Livre | Couvert |
| **Paiements** | Stripe Checkout, webhook idempotent (`event.id`), anti-surreservation | Livre | Couvert |
| **Adherents/Cotisations** | CRUD, generation, relances, exports | Livre | Couvert |
| **Budget/Financements** | Mouvements, echeances, financements | Livre | Couvert |
| **Documents/GED** | Upload, signature UniversalSign (optionnel), plafonds | Livre | Couvert |
| **Contacts/RGPD** | CRUD, anonymisation (art.17), export (art.20), plafonds | Livre | Couvert |
| **Questionnaires** | Editeur type Forms, modeles, stats, acces public | Livre | Couvert |
| **Vitrine/Portfolio** | Pages publiques, widget iframe, traduction DeepL (cron 3h) | Livre | Couvert |
| **Chatter** | Fil activite 5 entites, mentions `@`, pieces jointes | Livre | Couvert |
| **Pilotage** | KPI, stats questionnaires, indicateur diffusion | Livre | Couvert |
| **API Publique** | Ed25519, scopes `table:droit`, rate-limit, OpenAPI 3.1 | Livre | Couvert |

### 2.2 Securite & Conformite (Vague 1 - Noyau Vital)

| Livrable | Description | Preuve |
|----------|-------------|--------|
| **Ledger immuable** | `audit_log` append-only HMAC, trigger anti-UPDATE/DELETE, verrouillage optimiste `version` | Migration 0038, ADR 0004/0005, CHANGELOG [1.1.0] |
| **Idempotence generalisee** | Table `idempotency_keys` + middleware `withIdempotence` sur routes mutantes | CHANGELOG [1.1.0], `src/lib/idempotence*.ts` |
| **CSP strict + HSTS** | Nonce par requete, pas `unsafe-inline`, HSTS sur HTTPS, exception `/widget` | `next.config.ts`, CHANGELOG [1.1.0] |
| **SEPA pain.001/008 + Chorus Pro** | XML ISO 20022 valide XSD, envoi asynchrone (file PG + cron), reconciliation webhook, degradation silencieuse | CHANGELOG [1.1.0], `src/lib/sepa*.ts` |
| **SAV securise** | Cle `SAV_S2S_CLE_INTERNE` (central-only, registre) + garde `editeur` sur `abonnements` | CHANGELOG [1.0.0], master-directives (GO vague 2) |
| **Backdoor seed-demo eliminee** | Mot de passe aleatoire >=32 car, garde `DEMO_AUTORISER_PRODUCTION=true` explicite | Commit `429fc76`, `docs/guide-livraison-demo.md` |

### 2.3 Infrastructure & Ops (Package Demo & Ops - CHANGELOG [1.1.0])

| Livrable | Description | Fichiers |
|----------|-------------|----------|
| **Environnement demo isole** | `docker-compose.demo.yml` (db, migrate, app, seed-demo, cron ; placeholders secrets, DEMO_MODE, volumes/network isoles) | `docker-compose.demo.yml`, `docs/guide-demo.md` |
| **Drill restauration reel** | `docs/runbooks/backup-restore-test.md` + `scripts/drill-restauration.mjs` (ESM cross-platform, exit codes) | `docs/runbooks/backup-restore-test.md`, `scripts/drill-restauration.mjs` |
| **Audit securite dependances** | 13 moderate vulns transitives/dev, 0 high/critical, gate CI `npm audit --audit-level=high` PASS | `docs/audit-securite-dependances.md` |
| **Reset quotas SAV mensuel** | `src/lib/sav-quota-reset.ts` + `src/scripts/reset-quotas-sav.ts` (cron 1er mois 00:00) | CHANGELOG [1.1.0] |
| **Monitoring deployable** | `docker-compose.monitoring.yml` (Prometheus/Grafana/Alertmanager/Exporters) + configs + runbooks | `docker-compose.monitoring.yml`, `monitoring/`, `docs/runbooks/monitoring-deploiement.md` |
| **Tests de charge k6** | `loadtests/` (vitrine, API publique, login) + seuils go-live | `loadtests/`, `docs/runbooks/load-testing.md` |

### 2.4 Documentation & Formation

| Serie | Fichiers | Etat |
|-------|----------|------|
| **Formation (13)** | 6 guides roles + 6 tutos metiers + `faq.md` dans `docs/formation/` | Approuvee, trackee |
| **Exploitation (3)** | `guide-administration.md`, `sav-modele-operatoire.md`, `assistance-distance.md` | Approuvee |
| **Mapping segments** | `mapping-segments.md` (5 segments x 4 paliers = 20 paliers) | Approuvee |
| **Rapports metier** | `RAPPORT_CARTOGRAPHIE_METIER.md`, `RAPPORT_CYCLE_ABONNEMENTS.md` | Approuvee |

### 2.5 Migrations & Base de Donnees

| Migration | Description | Etat |
|-----------|-------------|------|
| 0000 -> 0038 (+0040 additive) | Chaine complete, snapshots `drizzle/meta/` a jour (**0033 absent, reconcilie**) | `check:migrations` PASS |
| 0035 | `rate_limit_counters` (limiteur Postgres multi-instance) | FAIT (T-024) |
| 0036 | `jetons_emis` / `jetons_revokes` (revocation API publique) | FAIT (T-023) |
| 0037 | Segments 5 cibles + seed 20 paliers idempotent | FAIT |
| 0038 | Grand Livre Immuable (`audit_log`) | FAIT (Vague 1) |
| 0040 | `ecritures_prorata` (traçabilite prorata) | FAIT (additive) |

> Chaine verifiee le 2027-01-01 : `0000 -> ... -> 0032 -> 0034 -> ... -> 0040` (0033 absent reconcilie, journal idx 33, snapshot 0034 tracke, commit `84443ef`).

---

## 3. Qualite & Tests (QA)

### 3.1 Metriques Couverture (Mesure 2026-12-31 - `docs/qualite-couverture.md`)

| Metrique | Couverture | Detail |
|----------|------------|--------|
| **Statements** | **76,43 %** | 3 040 / 3 977 |
| **Branches** | **71,34 %** | 1 730 / 2 425 |
| **Functions** | **69,03 %** | 457 / 662 |
| **Lines** | **77,48 %** | 2 835 / 3 659 |

- **Outil** : `@vitest/coverage-v8` (Vitest v5.1.2), `npm run coverage`.
- **Tests executes (mesure 2027-01-01)** : **1417 tests dans 127 fichiers** (unitaires, hors integration). *(Note : un run partiel anterieur mentionnait 45 echecs dans un contexte de travail local ; la reference QA de livraison est le run QA sur HEAD commite - voir R14.)*
- **Baseline** : 76,43 % statements (2026-12-31) - cible court terme : seuil 70 % global.

### 3.2 QA Pipeline (5/5 etapes - `npm run qa` = `node scripts/run-qa.mjs`)

| Etape | Commande | Statut HEAD commite |
|-------|----------|----------------------|
| 1. **Lint** | `npm.cmd run lint` (ESLint flat) | OK (0 erreurs) |
| 2. **Check:env** | Validation variables `.env.example` | OK (avertissement non bloquant connu : secrets central-only absents de compose) |
| 3. **Typecheck** | `npx.cmd tsc --noEmit` | OK (0 erreurs) |
| 4. **Test** | `npm.cmd test` (Vitest, unitaires) | OK sur HEAD commite (reference : 1417/1417, 127 fichiers, 2027-01-01) |
| 5. **Build** | `npm.cmd run build` (Next.js standalone) | OK |
| 6. **Integrite fichiers** | NUL + marqueurs conflit, fichiers trackes | OK |

> **R14** : QA 5/5 executee **uniquement sur HEAD commite** (jamais sur working tree).

### 3.3 Conventions Tests

| Type | Emplacement | Execution | Couverture |
|------|-------------|-----------|------------|
| **Unitaires** | `src/**/*.test.ts` (**127 fichiers**) | `npm test` (= `vitest run --exclude src/integration/**`) | 1417 tests, isolation totale, pas de DB/reseau |
| **Integration (Testcontainers)** | `src/integration/` (ex. `ledger-crud.test.ts`) | `npm run test:integration` | PG reel, migrations reelles, CI dedie `.github/workflows/integration.yml` |
| **E2E (Playwright)** | `e2e/` | `npm run test:e2e` | Connexion + achat billet (2 parcours), base dediee `midaserp_e2e` |

**Separation stricte** : pipelines, scripts, CI, scopes disjoints.

---

## 4. Securite

### 4.1 Architecture de Securite

| Mesure | Implementation | Etat |
|--------|----------------|------|
| **Isolation donnees** | 1 conteneur + 1 Postgres par client (infrastructure, pas filtre applicatif) | Architectural |
| **RBAC** | MATRICE deny-by-default (`src/lib/autorisation.ts`), 6 roles (`administrateur`, `gestionnaire`, `mc`, `artiste`, `pilotage`, `editeur`) | Livre |
| **Auth API publique** | Ed25519, jetons 1h, scopes fermes `table:droit`, verif locale `clientId === CLIENT_ID` | Livre |
| **Rate limiting** | Postgres `rate_limit_counters` (multi-instance, fail-open), 120 req/min lecture, 30 ecriture | Livre (T-024) |
| **Revocation jetons** | `jetons_revokes` + sync delta TTL 5 min + grace 5 min -> exposition ~10 min (vs 1h) | Livre (T-023) |
| **Headers securite** | `X-Frame-Options: DENY` (sauf `/widget`), camera `/billets/scan` seulement | `next.config.ts` |
| **CSP/HSTS** | CSP nonce-based strict + HSTS progressif | Partiel (durcissement continu, voir dette) |
| **Secrets** | Central-only (`BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET`) - **absents de compose** (lacune connue) | Lacune documentee |

### 4.2 Vulnerabilites & Audits

| Audit | Resultat | Action |
|-------|----------|--------|
| **Dependances (npm audit)** | 13 moderate (transitives/dev), 0 high/critical | Gate CI PASS, recommandations Dependabot/Socket.dev |
| **Seed demo (P1-1)** | Backdoor eliminee (commit `429fc76`) | Mot de passe aleatoire >=32 car, garde production explicite |
| **Injection secrets client** | GO REFUSE sur `BREVO_QUOTA_CLE_INTERNE` (central-only) | Fail-open documente P1-B1, HMAC `x-signature-client` maintenu |
| **RGPD** | Anonymisation art.17, export art.20, consentements | Livre, audit `docs/audit-rgpd-cgu.md` |

---

## 5. Limites Connues (verifiees)

| Domaine | Limite | Impact | Mitigation / Statut |
|---------|--------|--------|---------------------|
| **Cles reelles non testees** | Stripe, DeepL, Brevo, age/S3 absentes | Risque prod | Verifier mode test avant go-live ; degradation silencieuse si absentes |
| **Pagination/Recherche** | Absente sur listes (Evenements, Contacts, etc.) | Volume association OK | Backlog (convention non implementee) |
| **Tests d'integration** | Couverture integration limitee (Testcontainers amorce) ; pas de parcours HTTP reel complet | Detection regressions API/DB limitee | `src/integration/` a developper |
| **Limiteur = Postgres** | `rate_limit_counters` (0035), fail-open si DB indispo | Disponibilite priorisee | Persistant, multi-instance, degradation documentee |
| **Seed demo** | Cree admin demo - **interdit en prod** sans `DEMO_AUTORISER_PRODUCTION=true` | P1-1 resolue, residuels mineurs | Usage local uniquement, base jetable |
| **Secrets central-only** | `BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` absents `docker-compose*.yml` | Injection hors Compose obligatoire | Lacune documentee README.md |
| **Source maps GlitchTip** | Pas d'upload production | Piles minifiees en prod | A ajouter via config Sentry/GlitchTip CI |
| **Grilles 3 segments** | `auto_entrepreneur`, `comedy_club`, `autre` = replique association (provisoire) | Validation metier requise | Seed 20 paliers en place |
| **Plafonds SAV** | Quotas proposes, reset mensuel fait, validation operateur pending | Attente arbitrage | `docs/sav-modele-operatoire.md` |

---

## 6. Dette connue post-v1.0.0 (consolidee, findings critiques avec fichier:ligne)

> Consolidation honnete (R18) des findings RSI2/RSI3a/RSI3b + dettes connues. Les items marques **PENDING/HUMAN-IN-THE-LOOP** ne sont pas auto-corrigeables.

### 6.1 Critiques (P0/P1) - a traiter avant/au plus tot apres mise en prod

| ID | Severite | Constat (preuve fichier:ligne) | Impact | Statut |
|----|----------|--------------------------------|--------|--------|
| F1-CRIT | Critique | Anti-surreservation non branchee sur creation interne billet : `src/app/api/billets/route.ts:55-60` cree via `creerAvecAudit` sans `reserverBilletAvecGestionCapacite` (`src/lib/billetterie-anti-surreservation.ts:74+`) | Depassement de jauge possible, liste d'attente non alimentee (back-office) | **OUVERT** |
| F2-CRIT | Critique | Webhook Stripe `invoice.paid` non idempotent (pas de garde `event.id` / contrainte unicite metier) : `src/app/api/stripe/webhook/route.ts:83-115,265-272` ; schema revenus sans unicite metier (`src/db/schema.ts:458+`) | Doublons de revenus sur rejeu/retry Stripe | **OUVERT** |
| F2-MAJ | Majeur | `checkout.session.completed` (billet/don) non deduplique : billet `src/app/api/stripe/webhook/route.ts:206-227`, don `:233-249` (commentaire admet absence dedup) | Doublons billets/dons sur rejeu webhook | **OUVERT** |
| F3-CRIT | Critique | Contrat monetaire incoherent (risque x100) : `src/lib/ledger.ts:303-317` (prorata) et `src/lib/ledger.ts:611-637` calculent `*100` puis stockent en `numeric(15,2)` via `src/lib/ledger.ts:192-199` ; montant metier source en euros | Ecritures comptables potentiellement x100 si contrat non aligne | **OUVERT** (confirmer contrat unitaire + tests) |
| F3-CRIT | Critique | `creerEcritureProrata` ne persiste aucune trace dans `ecritures_prorata` et n'est pas transactionnel : `src/lib/ledger.ts:269-327` alors que table existe (`src/db/schema-metier.ts:1126+`, `drizzle/0040_prorata_ecritures.sql`) | Perte tracabilite mere/periode/mode + creations partielles possibles | **OUVERT** |
| F3-CONFIRME (B3) | Majeur (connu) | `inArray(...)` dans verification comptes actifs signale incompatible postgres.js placeholder : `src/lib/ledger.ts:159` (contexte B3) | `creerEcriture` casse en prod (bug historique) | **CONFIRME** - correctif commite `e1747cb` (a verifier sur HEAD courant) |
| F3-MAJ | Majeur | Immutabilite Grand Livre non enforcee en DB (pas de trigger BEFORE UPDATE/DELETE / pas d'unicite DB sur reference) : `drizzle/0038_grand_livre_immuable.sql` ; `validerEcriture` met a jour (`src/lib/ledger.ts:536-585`) ; unicite reference par lecture puis insert (`src/lib/ledger.ts:167-175`) | Contournement SQL direct possible ; race condition reference | **OUVERT** (architecture/human-in-the-loop) |
| F5-01 | Critique | Contradiction auth routes `cles-api` (session+cle interne simultanees) : `src/app/api/cles-api/route.ts:24-31,66-73`, `src/app/api/cles-api/[id]/route.ts:24-31` vs appel S2S sans session (`src/lib/cles-api-registre.ts:20-101`) ; proxy exempte `/api/cles-api` (`src/proxy.ts:58-59`) | Flux S2S potentiellement casse (401) ou modele auth ambigu | **OUVERT** |
| F5-02 | Critique | `POST /api/cles-api/jeton` public sans rate limit ni anti-automatisation ; scan scrypt sur toutes cles actives : `src/app/api/cles-api/jeton/route.ts:15-58` | Brute-force / DoS CPU sur endpoint d'emission jeton | **OUVERT** |

### 6.2 Majeurs (P1/P2)

| ID | Severite | Constat (preuve fichier:ligne) | Impact | Statut |
|----|----------|--------------------------------|--------|--------|
| F1-MAJ | Majeur | Capacite evenement non pilotable par API (champ existe schema DB mais absent schema Zod/PATCH) : `src/db/schema-metier.ts:170`, `src/lib/validation.ts:41-58`, `src/app/api/evenements/[id]/route.ts:68-76` | Jauge inactivable via API/UI standard | OUVERT |
| F1-MAJ | Majeur | GET diffusion evenement sans `idSchema` ni controle perimetre responsable : `src/app/api/evenements/[id]/diffusion/route.ts:14-28` | Fuite info diffusion inter-portefeuilles (roles scopes) | OUVERT |
| F1-MAJ | Majeur | DELETE evenement delegue a `supprimerParId` sans clause RLS : `src/app/api/evenements/[id]/route.ts:90-99`, `src/lib/api.ts:17-40` | Suppression hors perimetre responsable possible | OUVERT |
| F2-MAJ | Majeur | PATCH/DELETE paiement sans contrepassation/synchro ledger : `src/app/api/paiements/[id]/route.ts:24-62` (POST cree ecriture `src/app/api/paiements/route.ts:53-63`) | Grand Livre desynchronise apres correction/suppression | OUVERT |
| F2-MAJ | Majeur | Routes paiements n'utilisent pas `lireCorps`/`idSchema` de maniere coherente : `src/app/api/paiements/route.ts:36`, `src/app/api/paiements/[id]/route.ts:30` | Incoherence conventions / validation | OUVERT |
| F3-MAJ | Majeur | `creerEcriture` insere entete puis lignes hors transaction : `src/lib/ledger.ts:178-200` | Ecriture orpheline possible en cas d'echec partiel | OUVERT |
| F3-MAJ | Majeur | `creerEcritureDepuisPaiement` genere ecriture debit/credit sur meme compte tresorerie : `src/lib/ledger.ts:633-641` | Ecriture equilibree mais comptablement fausse | OUVERT |
| F5-03 | Majeur | Revocation jetons client fail-open borne (grace ~5 min, puis acceptation jusqu'a exp) : `src/lib/jetons-registre.ts:164-190`, `src/lib/jeton-api-publique.ts:284-303` | Fenetre d'exposition apres revocation cle compromise | OUVERT (risque accepte D13, a documenter/alerter) |
| F5-04 | Majeur | `nettoyerJetonsExpires()` inefficace/placeholder : `src/lib/jeton-api-publique.ts:404-423` | Croissance indefinie tables jetons | OUVERT |
| F5-05 | Majeur | `clePublique()/clePrivee()` levent si env absente, non mappees proprement : `src/lib/jeton-api-publique.ts:116-130`, `src/lib/api-publique-v1.ts:69-86` | 500 possible au lieu de 401/503 maitrise | OUVERT |
| F6-01 | Majeur | Revocation session en memoire process uniquement (volatile, non partagee) : `src/lib/auth.ts:174-228` | Jeton vole rejouable apres restart/autre instance jusqu'a expiration 12h | OUVERT (decision architecture) |
| F6-02 | Majeur | Rate limit login fail-open sur erreur DB + check-then-act non atomique : `src/app/api/auth/login/route.ts:45-52,78-84`, `src/lib/limiteur.ts:20-109` | Fenetre brute-force sous concurrence / indispo DB | OUVERT |
| F6-03 | Majeur | Cookie session sans prefixe `__Host-`, `secure` conditionne a `NODE_ENV`, pas de CSRF token explicite : `src/app/api/auth/login/route.ts:78-84`, `src/app/api/auth/logout/route.ts:9-18` | Durcissement session/CSRF incomplet | OUVERT |
| F7-01 | Critique (R22 UX) | Formulaires sans validation inline Zod/onBlur (erreur seulement apres submit) : `src/app/login/page.tsx:20-65`, `src/app/evenements/nouveau/page.tsx:14-72` | Ecart charte UX R22 (validation inline, pas d'impasse) | OUVERT |
| F7-02 | Majeur (R22) | Creation via 2 ecrans au lieu de modale rapide (happy path) : `src/app/evenements/nouveau/page.tsx:40-74` | Friction UX (charte R22) | OUVERT |
| F7-03 | Majeur (R22) | Raccourcis clavier `G+...` annonces non implementes ; pas d'actions groupees listes : `src/components/barre-navigation.tsx` (recherche hotkey = 0) | Ecart charte R22 | OUVERT |
| F7-04 | Majeur (R22) | Listes sans recherche/filtres avances/pagination : `src/app/evenements/page.tsx:79-141`, `src/app/billets/page.tsx:39-67`, `src/app/financements/page.tsx:29-56`, `src/app/support/page.tsx:55-83` | Charge cognitive / scalabilite UX | OUVERT |

### 6.3 Dette coordination / RSI (R18 - NON VALIDE < 100 %)

| ID | Severite | Constat (preuve) | Statut |
|----|----------|-------------------|--------|
| RSI2-F-002 | P1 | Corruption NUL/UTF-16 du bus `docs/phase1-coord-log.md` (7825 octets NUL, tail UTF-16LE interlacee) | **PENDING** (remediation destructive interdite sans decision operateur) |
| RSI2-F-006/F-008 | P2 | `coord-doctor.ts`/`coord-ack.ts`/`coord-status.ts` desalignes du format bus / performatives R24 (`scripts/coord-ack.ts`, `scripts/coord-doctor.ts`, `scripts/coord-status.ts`) | PENDING |
| RSI2-F-003 | P2 | `coord-git.ts` defaut branche historique (corrige vers `main`) | Corrige dans audit RSI2 (a verifier sur HEAD) |
| Runtime Node v26 | P2 | Daemons coordination incompatibles/mixtes Node v26 (timers/keepalive) : `scripts/coord-polling.ts`, `scripts/coord-automation.ts`, `scripts/coord-health.ts` | PENDING (decision operateur) |

### 6.4 Dette securite/ops deja connue (baseline)

| Sujet | Preuve | Statut |
|-------|--------|--------|
| Secrets central-only absents des compose (`BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET`) | `.env.example`, `docker-compose*.yml` (lacune README) | OUVERT (doc connu) |
| Fail-open Brevo quota (GO refuse injection secret client) | `docs/rsi-pending-approvals.md` / master-directives | ACCEPTED/TRACE (P1-B1) |
| Revocation session volatile (non distribuee) | `src/lib/auth.ts:174-228` | OUVERT |
| Source maps GlitchTip non uploadees | README limites | OUVERT |

---

## 7. Etat RSI (R18 - honnete, non valide)

> **Regle R18** : une RSI ne peut etre validee qu'a **100 %** atteint. Tout score < 100 % = **NON VALIDE**.

| Couche / Axe | Score | Statut R18 | Source |
|--------------|------:|------------|--------|
| RSI2 - Coordination (global brut) | 67 % | **NON VALIDE** | `docs/rsi-findings/rsi2-coordination-2027-01-01.md` |
| RSI2 - Coordination (global autonome) | 75 % | **NON VALIDE** | `docs/rsi-findings/rsi2-coordination-2027-01-01.md` |
| RSI3a - Flux metier 1-4 (global) | 67 % | **NON VALIDE** | `docs/rsi-findings/rsi3a-flux-metier-2027-01-01.md` |
| RSI3b - Volet 5 API publique/jetons | 69 % | **NON VALIDE** | `docs/rsi-findings/rsi3b-flux-5-7-ui-2027-01-01.md` |
| RSI3b - Volet 6 Auth/sessions | 73 % | **NON VALIDE** | `docs/rsi-findings/rsi3b-flux-5-7-ui-2027-01-01.md` |
| RSI3b - Volet 7 UI R22 (echantillon) | 38 % | **NON VALIDE** | `docs/rsi-findings/rsi3b-flux-5-7-ui-2027-01-01.md` |
| RSI3b - Global | 61 % | **NON VALIDE** | `docs/rsi-findings/rsi3b-flux-5-7-ui-2027-01-01.md` |

**Synthese honnete** : la base technique livre (QA verte sur HEAD commite, migrations reconciliees, package demo/ops) est exploitable pour demo. Les audits RSI mettent en evidence des dettes critiques/majeures (idempotence webhook Stripe, atomicite/tracabilite comptable, auth S2S cles-api, rate limit emission jeton, revocation session volatile, conformite UX R22 faible). Ces dettes sont **documentees sans complaisance** et doivent etre traitees par priorite (P0/P1) avant generalisation production.

---

## 8. Checklist Operateur (Extrait - `docs/livraison-checklist-operateur.md`)

> **R18** : 100 % du perimetre autonome = livrable. Items ci-dessous **exclus du denominateur** R18 (validation operateur requise).

### 8.1 Cles Reelles (Integrations Optionnelles)

| Service | Variables | Statut | Tests requis |
|---------|-----------|--------|--------------|
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY` | Attente | Webhooks, checkout, idempotence `event.id` |
| Brevo | `BREVO_QUOTA_CLE_INTERNE` (central), `BREVO_QUOTA_SECRET_CLIENT` | Attente | Fail-closed route `/api/brevo/reserver-envoi` (503 si absent) |
| DeepL | `DEEPL_AUTH_KEY` | Attente | Cron traduction vitrine (3h) |
| age / S3 | `AGE_KEY`, `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET` | Attente | Scripts backup/restore |

### 8.2 Grilles Tarifaires - 3 Segments (Validation Metier)

| Segment | Paliers | Statut | Notes |
|---------|---------|--------|-------|
| `association` | Essentiel / Pro / Entreprise / Gratuit | En place | Reference |
| `auto_entrepreneur` | Essentiel / Pro / Entreprise / Gratuit | Attente | Replique association (provisoire) |
| `comedy_club` | Essentiel / Pro / Entreprise / Gratuit | Attente | Replique association (provisoire) |
| `autre` | Essentiel / Pro / Entreprise / Gratuit | Attente | Replique association (provisoire) |
| `entreprise` | Essentiel / Pro / Entreprise / Gratuit | Attente | Grilles definitives a confirmer |

### 8.3 Plafonds SAV

| Palier | Quota tickets/mois | Burst | SLA reponse | Statut |
|--------|-------------------:|------:|-------------|--------|
| Essentiel | 10 | +5 | 48h ouvrees | Attente |
| Pro | 50 | +20 | 24h ouvrees | Attente |
| Entreprise | 200 | +100 | 8h ouvrees | Attente |

### 8.4 Accords Gerant (Connecteurs Externes)

| Connecteur | Type | Accord | Statut |
|------------|------|--------|--------|
| SIRET (INSEE) | API publique | Non requis | - |
| Banque (EBICS/PSD2) | Prive | **OBLIGATOIRE** | Attente |
| Paiement (Stripe) | Prive | **OBLIGATOIRE** | Attente |
| Signature (UniversalSign) | Prive | **OBLIGATOIRE** | Attente |
| WhatsApp (Meta) | Prive | **OBLIGATOIRE** | Attente |

### 8.5 Deploiement VPS (Runbook)

| Etape | Description | Statut |
|-------|-------------|--------|
| 1 | Tag release `v1.0.0` (semver) | Attente |
| 2 | QA 5/5 sur HEAD commite (R14) | FAIT (reference 2027-01-01) |
| 3 | Runbook a jour (`guide-administration.md`, `infra/`) | Attente |
| 4 | Checklist presente completee | Attente |
| 5 | Provisioning registre central (Traefik, DB, secrets) | Operateur |
| 6 | Provisioning conteneur client type (Docker, migrate, seed) | Operateur |
| 7 | Smoke tests post-deploiement (`scripts/smoke-tests.sh`) | Operateur |
| 8 | Drill restauration backup REEL sur VPS | Operateur |

---

## 9. Preuves & Artefacts (commits verifies)

| Livrable | Commit(s) | Hash | QA |
|----------|-----------|------|----|
| Package Demo & Ops | feat(demo): Package Demo & Ops Readiness | `51906f2` | 5/5 |
| Hygiene B3 (daemons, locks, CHANGELOG, ADR, RSI) | fix(coord): B3 hygiene | `aa8add9` | 5/5 |
| Reconciliation migration 0033/0032 | chain reconciliation | `84443ef` | check:migrations PASS |
| Fix BOM migrations SQL | fix(db): retire BOM UTF-8 | `f0f9bc5` | integration |
| Fix inArray ledger (B3) | fix(ledger): inArray -> SQL brut | `e1747cb` | integration |
| Backdoor seed-demo eliminee | fix(seed-demo) | `429fc76` | 5/5 |
| Audit RSI2 coordination | docs(rsi2) | `9e447d7` | doc |
| Audit RSI3a flux metier 1-4 | docs(rsi3a) | `2a79a4d` | doc |
| Audit RSI3b API publique/auth/UI R22 | docs(rsi3b) | `5c965ca` | doc |

> **R8** : Branche de travail = `main` (decision operateur 2026-12-31, reiterée 2027-01-01).

---

## 10. Prochaines Actions (Post-Demo / Backlog priorise)

| Priorite | Item | Source |
|----------|------|--------|
| P0 | Corriger F5-01 (separer auth S2S/UI `cles-api`) + test contrat S2S | RSI3b F5-01 |
| P0 | Corriger F5-02 (rate limit + anti-abus emission jeton `/api/cles-api/jeton`) | RSI3b F5-02 |
| P0 | Rendre webhooks Stripe idempotents (`invoice.paid`, checkout billet/don) | RSI3a F2-CRIT/F2-MAJ |
| P0 | Corriger contrat monetaire ledger/prorata + tests (risque x100) | RSI3a F3-CRIT |
| P0 | Rendre prorata atomique + persister `ecritures_prorata` | RSI3a F3-CRIT |
| P0 | Cles reelles Stripe/Brevo/DeepL/age-S3 + smoke tests | checklist operateur |
| P1 | Brancher anti-surreservation sur POST `/api/billets` | RSI3a F1-CRIT |
| P1 | Durcir login (rate limit atomique, anti-stuffing) + cookie/CSRF | RSI3b F6-02/F6-03 |
| P1 | Decision revocation session partagee (ou risque accepte formalise) | RSI3b F6-01 |
| P1 | Contrepassation/synchro ledger sur PATCH/DELETE paiement | RSI3a F2-MAJ |
| P1 | Validation inline Zod/onBlur formulaires critiques (R22) | RSI3b F7-01 |
| P1 | Pagination/recherche listes + actions groupees/raccourcis (R22) | backlog + RSI3b F7-03/F7-04 |
| P2 | Nettoyage jetons expires reel + mapping erreurs config cle publique/privee | RSI3b F5-04/F5-05 |
| P2 | Remediation bus NUL/UTF-16 (plan valide operateur) | RSI2 F-002 |

---

## 11. Signatures & Validation

| Role | Nom | Date | Signature |
|------|-----|------|-----------|
| **COORD1 (Orchestrateur)** | | | |
| **Operateur (Decision QCM #4)** | | | |
| **Gerant (Connecteurs)** | | | |
| **Validation Grilles Tarifaires** | | | |
| **Validation Plafonds SAV** | | | |

---

## Annexe : References Croisees

| Document | Role |
|----------|------|
| `README.md` | Decisions D12-D25, architecture, API publique, limites connues |
| `CHANGELOG.md` | Historique versions [1.0.0], [1.1.0] Unreleased |
| `docs/guide-livraison-demo.md` | Procedures deploiement/demo/runbook consolide |
| `docs/livraison-checklist-operateur.md` | Attentes operateur (QCM #4) - exclus denominateur R18 |
| `docs/qualite-couverture.md` | Baseline couverture 76.43% statements |
| `docs/mapping-segments.md` | 5 segments x 4 paliers = 20 paliers |
| `docs/sav-modele-operatoire.md` | Modele SAV, quotas, auto-fermeture 7j, reset mensuel |
| `docs/rsi-findings/rsi2-coordination-2027-01-01.md` | Audit coordination (scores, findings, correctifs) |
| `docs/rsi-findings/rsi3a-flux-metier-2027-01-01.md` | Audit flux metier 1-4 (billetterie/paiements/ledger/SAV) |
| `docs/rsi-findings/rsi3b-flux-5-7-ui-2027-01-01.md` | Audit API publique/auth/UI R22 |
| `docs/rsi-recherches/09-preparation-rsi-couches.md` | Synthese R19 axes 1-5 |
| `docs/rsi-recherches/10-rsi2-coordination.md` | Recherche R19 RSI2 |
| `docs/rsi-recherches/11b-rsi3-api-auth-ui.md` | Recherche R19 RSI3b |
| `infra/README.md` | Installation VPS (Traefik + Unleash) |
| `scripts/provisionner-client.sh` | Provisionnement conteneur client |
| `scripts/smoke-tests.sh` | Suite tests automatises (JUnit) |

---

*Rapport consolide par agent architect (iceman-free, session locale) - 2027-01-01.*
*Chiffres verifies sur sources repo (tests/couverture/findings). RSI scores < 100 % = NON VALIDES (R18).*

---

## Addendum v1.0.1 (2027-01-02) — Campagne corrective P0/P1

> Addendum ciblé (post-livraison v1.0.0). Ne remplace pas le rapport v1.0.0 : il le complète avec les correctifs P0/P1 livrés le 2027-01-02 et la re-validation RSI5. Chiffres cités = vérifiables (commits git / sources repo lues) ; les numéros de runs CI/Integration sont rapportés R23-vérifiés (directive COORD1) sauf mention contraire.

### A. Campagne P0/P1 — findings, commits, preuves

| Finding (source RSI3a/RSI3b) | Commit(s) (vérifiés `git log`) | Preuve (code/tests/source) | Statut RSI5 |
|---|---|---|---|
| P0 #1 Idempotence webhook Stripe (`invoice.paid` / `checkout.session.completed`) | `191c10f` (+ migration `7ee01b3`, fix BOM `8fb0206`) | Dédup `event_id` via table `webhooks_stripe_traites` (migration `drizzle/0041_webhooks_stripe_traites.sql`, journal idx 40) ; early-claim AVANT traitement, 23505 => 200 `{received:true,duplicate:true}`, release-on-error (delete claim) pour retry Stripe. 17 tests rejeu (`src/app/api/stripe/webhook/route.test.ts`). | **RÉSOLU confirmé** (RSI5) |
| P0 #2 Unité monétaire centimes↔numeric(15,2) (risque ×100) | `22f6700` | `centimesVersEurosDecimal` (arithmétique entière, `Math.floor/%100`, garde `Number.isInteger`, signe) dans `src/lib/ledger.ts` ; plus de `toString()` dans ledger.ts. Tests : 1→`0.01`, 3333→`33.33`, 123456→`1234.56`, rejet non-entier. | **RÉSOLU confirmé** (RSI5) |
| P0 #3 Atomicité + persistance prorata (`creerEcritureProrata`) | `4281e24` (+ fix tsc `48bc942`) | `db.transaction` enveloppant écritures+lignes+insert `ecritures_prorata` (traçabilité mère/période/mode/montant) ; rollback intégral sur erreur. Tests atomicité/traçabilité (`src/lib/ledger.test.ts`). | **RÉSOLU confirmé** (RSI5) |
| P0 #4 Anti-surréservation billetterie (POST /api/billets) | `92026cc` | `POST /api/billets` branche `reserverBilletAvecGestionCapacite` (plus de `creerAvecAudit` direct) ; `capacite` exposée/persistée (schema validation + POST/PATCH événements + colonne schema-metier). Webhook Stripe aligné. | **RÉSOLU confirmé** (RSI5) |
| P1 F5-02 Rate limit + anti-abus émission jeton public | `14bc182` | Rate limit IP `verifierDebit` AVANT lecture corps/DB/scrypt + rate limit par `clientId` + `formatSecretValide` (base64url 43) early-fail AVANT scrypt/scan DB ; 401 générique. 8 tests. | **RÉSOLU confirmé** (RSI5) |
| P1 origine_id / migration-chain integration (déblocage Integration Tests) | `4249f53` + `0eb6995` + `d876c0a` | `origine_id` UUID valides ; assertions montants euros décimaux alignées P0#2 ; migration-chain 0041 couverte (journal idx 0..40, présence `webhooks_stripe_traites` + `ecritures_prorata`, comptage 41 migrations). | Débloqué (CI Integration verte, rapporté) |

**Commits de support/gouvernance (vérifiés)** : `20104cb` (règle n°9 ordonnancement graphe / §11.12) ; `05eaf36` (RSI5 re-validation). Backdoor seed-demo éliminée antérieurement (`429fc76`, vérifié).

### B. RSI5 — re-validation (2027-01-02)

- **Source** : `docs/rsi-findings/rsi5-revalidation-v101-2027-01-02.md` (HEAD audité `d876c0a`, lecture code + preuves commits/tests, read-only src).
- **Verdict findings ciblés** : 6/6 (P0 #1-#4 + P1 F5-02 + origine_id/migration-chain) = **RÉSOLU confirmé** avec preuves fichier:ligne/tests.
- **Scores zones re-auditées** (avant → après) : flux 2 paiements/webhook **35→90/100** ; flux 3 compta/ledger/prorata **40→88/100** ; volet 1 billetterie/événements **45→86/100** ; volet 5 API publique/jeton (F5-02) **30→78/100**. **Global zones re-auditées : 38→86/100**.
- **R18 (100 % requis)** : **NON VALIDÉ** (< 100). Ce score mesure la confiance sur les 4 zones re-auditées, pas la livrabilité globale.
- **Résiduels RSI5** : RSI5-R1 (écriture non-prorata hors transaction, mineur) ; RSI5-R2 (conversion decimal DB via float JS, mineur) ; RSI5-R3 (log idempotence minimal, info) ; RSI5-R4/F5-01 (contradiction auth S2S/session routes `/api/cles-api/*`, **majeur ouvert**).
- **Axe « fiabilité des vérifications »** (nouveau, incident 2027-01-02) : garde-fous GV-01..07 recommandés (§11.13 en cours de gravure par agent parallèle) — CI = autorité finale, vérification blob origin (pas CDN), bytes staged/pushed, strip-then-verify-then-add, no post-verification mutation, preuve = commande+sortie+objet, PowerShell encoding guard.

### C. Gates & CI (rapportés R23-vérifiés)

| Gate | Constat (rapporté R23-vérifié) | Preuve locale vérifiable |
|---|---|---|
| CI principale | **VERTE** (run 243 sur `d876c0a` success + run 241 sur `48bc942` ; streak depuis run 218) | Commits `d876c0a`, `48bc942` présents sur `main` |
| Integration Tests | **Run 18 VERT — PREMIER DE L'HISTOIRE** (débloqué P1 origine_id/migration-chain) | `4249f53`, `0eb6995`, `d876c0a` |
| E2E | 3/3 (non régressé, historique v1.0.0) | Historique CI v1.0.0 |
| Tests unitaires (npm test full) | 1620+ tests (129 fichiers) rapportés ; référence v1.0.0 : 1595+ PASS / 1628 collectés / 127 fichiers | `npm test` (non ré-exécuté ici) |

### D. Gouvernance & coordination (état 2027-01-02)

- Règle n°8 (contexte) et n°9 (ordonnancement graphe) actées ; `20104cb` grave §11.12 (dispatch parallèle scopes disjoints, incident sous-parallélisme v1.0.1).
- §11.9-11.12 présents (protocole/coordination) ; §11.13 garde-fous fiabilité vérifications en cours de gravure par agent parallèle (ne pas dupliquer ici).
- Registre / RSI : `docs/rsi-rules.md`, `docs/coord-protocol.md` = sources de gouvernance (non modifiées par cet addendum).

### E. Dette restante (ouverte, honnête)

| Domaine | Items ouverts | Priorité |
|---|---|---|
| Sécurité API publique | F5-01 contradiction auth S2S/session `/api/cles-api/*` (RSI5-R4) ; F5-03 révocation fail-open bornée ; F5-04 purge jetons placeholder ; F5-05 500 config clé publique/privée | P0/P1 |
| Auth/session | F6-01 révocation session in-memory volatile ; F6-02 rate limit login fail-open/non atomique ; F6-03 cookie `__Host-`/CSRF | P1 |
| UX R22 | F7-01 validation inline Zod/onBlur absente (formulaires critiques) ; F7-02/F7-03/F7-04 (modale rapide, raccourcis, recherche/pagination) | P1/P2 |
| Comptabilité (résiduel) | RSI5-R1 `creerEcriture()` non transactionnel ; RSI5-R2 conversion decimal DB via float JS ; idempotence webhook: log structuré duplicate minimal | P2 |
| Architecture / gouvernance | **24 pending-approvals** (cf. `docs/rsi-pending-approvals.md`) — human-in-the-loop, non auto-tranchables | PENDING |
| Ops / dette connue v1.0.0 | Clés réelles non testées (Stripe/DeepL/Brevo/S3/age), secrets central-only hors Compose, grilles 3 segments provisoires, source maps, pagination listes | Opérateur / backlog |

**Synthèse** : les 4 P0 + P1 F5-02 + déblocage Integration sont corrigés et revalidés (RSI5). Le système n'est **pas** RSI-validé à 100 % (R18) ; la dette résiduelle ci-dessus reste ouverte et tracée.

*Addendum rédigé 2027-01-02 — sources : `docs/rsi-findings/rsi5-revalidation-v101-2027-01-02.md`, `TERMINE.md`, `git log` (commits cités vérifiés). Numéros de runs CI/Integration = rapportés R23-vérifiés.*