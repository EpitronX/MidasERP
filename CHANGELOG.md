# Changelog

Toutes les modifications notables de MidasERP sont documentées dans ce
fichier.

Format : [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) —
Versionnage : [Semantic Versioning](https://semver.org/lang/fr/).

Les entrées sont classées par version puis, dans chaque version, par type
(`Ajouté`, `Modifié`, `Sécurité`, …). La ligne `[1.1.0] - Unreleased`
regroupe le travail en cours, non encore publié.

## [1.1.0] - Unreleased

Vague 1 « Noyau Vital » + jalons de documentation du 2027-01-01.

### Ajouté

- **Ledger immuable** : journal d'audit `audit_log` append-only signé
  HMAC (trigger anti-UPDATE/DELETE au niveau base, écriture transactionnelle
  avec l'écriture métier, verrouillage optimiste `version`) — ADR 0004
  (journal d'audit) et ADR 0005 (périmètre Vague 1) ; migration 0038
  « Grand Livre Immuable ».
- **Idempotence généralisée** : table `idempotency_keys` + middleware
  `withIdempotence` sur les routes mutantes (API publique, webhooks,
  checkout, paiements/billetterie) — rejeu → réponse mémorisée, conflit →
  409, clé absente → 400 documenté.
- **CSP strict + HSTS** : nonce par requête, aucune directive
  `unsafe-inline`, `Strict-Transport-Security` sur toutes les réponses
  HTTPS, exception unique et documentée pour `/widget` (iframe cliente) —
  cf. `next.config.ts`.
- **SEPA pain.001/008 + Chorus Pro** : génération XML ISO 20022 validée
  contre les schémas, envoi asynchrone (file Postgres + cron), réconciliation
  par webhook, dégradation silencieuse si le connecteur n'est pas configuré.
- **Catalogage roadmap vagues 2/3** : `docs/roadmap-vagues-2-3.md`
  (~280 items catégorisés L/M/S, dépendances, dimension temporelle R21,
  principes directeurs §20) — réalisé par COORD-B2.
- **ADR 0004** (les conventions du projet priment sur la stack de
  `a-faire.txt` : ESLint flat > Biome, auth HMAC 12 h > Better-Auth,
  Postgres seul > Redis/BullMQ/NATS) et **ADR 0005** (périmètre Section 1
  de `a-faire.txt` : Vague 1 « Noyau Vital »).
- **Environnement démo isolé** : `docker-compose.demo.yml` (db, migrate, app, seed-demo, cron ; placeholders secrets, DEMO_MODE, volumes/network isolés) + `docs/guide-demo.md` (runbook ≤3 clics/parcours R22 UX : vitrine, inscription, don, admin).
- **Drill restauration réel documenté** : `docs/runbooks/backup-restore-test.md` journal drill complété (Docker indisponible sur poste actuel → procédure manuelle pas-à-pas générée par `scripts/drill-restauration.mjs` mode manuel, journal §3 rempli, commandes exactes, pré-requis pour lever le blocage sur CI/VPS avec Docker) + `scripts/drill-restauration.mjs` (automatisation cross-platform, mode manuel, exit codes).
- **Audit sécurité dépendances** : `docs/audit-securite-dependances.md` (13 moderate vulns transitives/dev, 0 high/critical, gate CI `npm audit --audit-level=high` PASS, recommandations supply-chain : Dependabot, workflow audit hebdo, Socket.dev, licences).
- **Reset quotas SAV mensuel (cron)** : `src/lib/sav-quota-reset.ts` (helper pur testable, 28 tests) + `src/scripts/reset-quotas-sav.ts` (script cron 1er du mois 00:00, fenêtre mois précédent, log JSON structuré) + Dockerfile cron entry (`0 0 1 * *`) + `src/lib/sav-quota-reset.test.ts` (28 tests PASS).
- **Monitoring déployable** : `docker-compose.monitoring.yml` (Prometheus/Grafana/Alertmanager/Node Exporter/Postgres Exporter/cAdvisor/Blackbox) + `monitoring/` configs corrigées (alerting-rules uniques, inhibition rules, file_sd clients) + `docs/runbooks/monitoring-deploiement.md` (pas-à-pas, test alerte, maintenance).
- **Tests de charge k6 — baseline locale documentée** : `loadtests/`
  (vitrine, API publique, login) + `docs/runbooks/load-testing.md`.
  - Baseline locale : Docker indisponible sur le poste d'exécution →
    procédure VPS pas-à-pas documentée (§11 du runbook) avec commandes
    exactes, prérequis et capture des résultats.
  - Scripts k6 prêts : vitrine (p95 < 500 ms), API publique (p95 < 300 ms,
    nécessite un jeton Ed25519 réel), login (p95 < 400 ms, mot de passe
    seed-demo).
  - Seuils go-live documentés : p95 vitrine < 500 ms, API < 300 ms, login
    < 400 ms, 0 erreur 5xx, taux d'erreur < 1 %.

### Modifié

- **Directive UX User Flow opérateur 2027-01-01 (R22)** : gravée dans
  `AGENTS.md` et `docs/charte-ux-userflow.md` — chemin le plus court
  (Happy Path, clics/écrans évalués avant code), loi de Hick (champs
  strictement nécessaires, options avancées repliables), validation inline
  temps réel sans impasse ni perte de saisie, raccourcis / modales /
  actions groupées.
- **Prévu au prochain tag** : alignement de `package.json#version` sur
  `1.1.0`.

## [1.0.0] - 2026-12-31

Bilan de la session historique d'intégration (vagues A à H, QA verte sur
HEAD committé).

### Ajouté

- **5 segments cibles** : enums `SegmentCible` (`association`,
  `entreprise`, `auto_entrepreneur`, `comedy_club`, `autre`) + migration
  0037 + seed idempotent de 20 paliers (5 segments × 4 paliers).
- **Checkout Stripe billets/dons** : 2 routes de checkout + webhook étendu
  (idempotence `event.id`, anti-surréservation), sans migration.
- **Baseline qualité** : 948 tests unitaires sur 101 fichiers
  (`npm test`), couverture mesurée 76,43 % statements
  (`docs/qualite-couverture.md`), `npm run qa` (lint → check:env →
  typecheck → test → build + intégrité fichiers).
- **Chaîne de migrations** portée jusqu'à la **0037** (snapshots et
  journal `drizzle/meta` à jour, `check:migrations` PASS).

### Modifié

- **Intégration git finalisée** : poussées explicites sur `main` (opérateur
  autorisé) + synchronisation du dépôt `coord-system` (pattern daemons
  Node 22, UTF-8 strict, snapshots atomiques RSI).
- **Backlog exécuté** : révocation jetons API publique (T-023, migration
  0036), limiteur multi-instance Postgres (T-024, migration 0035),
  `db:seed` idempotent, restauration lint-staged/husky (T-059),
  durcissement diffusion MATRICE (T-061).

### Sécurité

- **SAV sécurisé** : clé dédiée `SAV_S2S_CLE_INTERNE` (central-only, au
  registre) + garde `editeur` sur la table `abonnements` — fuite
  inter-clients P1-1 fermée, aucune injection de secret dans les déploiements
  clients (`GO REFUSÉ` maintenu sur `BREVO_QUOTA_CLE_INTERNE`).
- **Backdoor `db:seed` démo éliminée** (P1-1) ; hooks T-112 réalignés
  ESLint flat (Biome retiré, `husky/pre-commit --no-stash`).
