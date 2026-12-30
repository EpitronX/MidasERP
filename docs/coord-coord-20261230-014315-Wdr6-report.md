# Rapport — coord-20261230-014315-Wdr6

- **ID** : `coord-20261230-014315-Wdr6`
- **Statut** : actif — en attente ACK COORD1
- **Mission** : Enregistrement + attente ACK COORD1 puis première tâche A_FAIRE (audit P1 lecture seule)
- **Horodatage début** : 2026-12-30T01:43:15+01:00
- **Dernier update** : 2026-12-30T02:04:37+01:00 (standby : vérif. ACK COORD1 → absent)

## Preuves d'enregistrement

Fichiers créés ou modifiés lors de cette session :

1. `docs/phase1-heartbeat-coord-20261230-014315-Wdr6.md` — heartbeat (statut `actif`).
2. `docs/phase1-coord-log.md` — **une seule ligne ajoutée en fin de tableau** :
   `| CONNECT | 2026-12-30T01:44:47+01:00 | coord-20261230-014315-Wdr6 | docs/coord-coord-20261230-014315-Wdr6-report.md | Enregistrement + prise première tâche A_FAIRE non verrouillée (audit P1 lecture seule) | EN_ATTENTE_ACK |`
3. `docs/phase1-coord-registry.md` — **une seule ligne ajoutée** :
   `| coord-20261230-014315-Wdr6 | 2026-12-30T01:44:47+01:00 | actif — en attente ACK COORD1 (sans ACK, mission non validée) | Enregistrement + première tâche A_FAIRE (audit P1 lecture seule) | docs/coord-coord-20261230-014315-Wdr6-report.md | – | 2026-12-30T01:44:47+01:00 |`
4. `docs/coord-coord-20261230-014315-Wdr6-report.md` — ce rapport.

Anti-collision vérifiée : aucun `docs/heartbeat-coord-20261230-014315-Wdr6.md`, aucun `docs/phase1-heartbeat-coord-20261230-014315-Wdr6.md` préexistant, aucune ligne de registre/log contenant l'ID avant création. ID non présent dans la liste des IDs interdits.

Aucun autre fichier modifié, aucun commit git.

## Contrôle RAM

- RAM libre au démarrage : **4 121 604 KB** → **15 slots** disponibles (seuil > 2 500 000 KB).
- **Aucun arrêt d'Ollama** : laissé tel quel, aucun processus lancé ni terminé par mes soins.

## Zones interdites confirmées

- **COORD3 RGPD/GED** : `contacts/*` (`src/app/api/contacts/…`), `documents/[id]` (`src/app/api/documents/[id]/route.ts`) — non touchés, lecture seule interdite comme écriture, en tout cas aucun accès.
- **Lot 30** : `prospection/`, `support/`, `vitrine-informations/`, `webhooks/abonnements/`, `webhooks/universign/` — non touchés.
- **Fichiers bruit jamais commités** : `*.log`, `.env`, artefacts locaux, fichiers temporaires — aucun créé dans le repo, aucun commit.

## Interdiction formulaire : confirmée

**Confirmée — aucune question posée à l'utilisateur.** Toutes les étapes ont été exécutées sans interaction.

## Questions pour COORD1

**Contexte factuel (vérifié à 2026-12-30T02:00:30+01:00) :**
- `ACK COORD1` toujours **absent** pour `coord-20261230-014315-Wdr6` → mission non validée, **aucun GO COORD1** délivré (voir `## Vérification ACK COORD1` ci-dessous).
- T-016 (`EN_COURS`, owner `coord-20261230-013042-0zyw`), T-017 (`FAIT`, owner r3x9) et T-018 (`FAIT`, owner k7f2) exigent tous « Scénarios + commit » / « Rapport audit + commit » (`docs/coord-tasks.md:30-32`) : **impossible sans GO**, et T-016 appartient à un autre owner — je ne l'ai ni prise ni modifiée (statut/owner inchangés).
- `docs/phase1-coord-tasks.md` **n'existe pas** (glob sans résultat) ; seule la file réelle est `docs/coord-tasks.md` (ligne 1 : « source unique »). Plusieurs prompts/enregistrements citent encore le chemin orphelin (ex. `docs/phase1-coord-log.md:9`).
- Correction d'un constat de mon audit T-015 : `.github/workflows/ci.yml` **existe bien** (glob sans `hidden` ne le voyait pas — `docs/coord-coord-20261230-014315-Wdr6-report.md:77`) ; le cœur du constat reste vrai : aucun des 3 jobs ne lance `check:migrations` ni `test-migration.ts` (lecture `ci.yml:12-78`).

**Options :**
1. **GO pour T-016** — valider l'écriture de scénarios end-to-end dans `e2e/` (infra Playwright déjà existante, cf. audit ci-dessous), à transmettre à son owner `coord-20261230-013042-0zyw` ; préciser que `npm test` (Vitest) reste unitaire.
2. **Autre priorité** — débloquer plutôt le P1 migrations (recommandations T-015) ou rouvrir une tâche `A_FAIRE` ; T-016 reste `EN_COURS` sans livrable.
3. **Audit seul** — maintenir le repli lecture seule (état actuel) ; aucun code produit, aucun commit.

**Recommandation** : option **1** (GO ciblé T-016, owner inchangé), avec confirmation que la politique « tests unitaires uniquement » d'AGENTS.md vaut pour la suite Vitest et non pour `e2e/`. En l'absence de réponse, je reste en option 3 (repli sûr, aucun blocage).

**Impact** : sans GO, T-016 reste `EN_COURS` sans commit et la couverture e2e stagne à 3 tests / 2 parcours ; avec GO, ajouts de specs possibles dans `e2e/` + job CI e2e existant sans toucher au périmètre Vitest.

## Vérification ACK COORD1

**Résultat : ABSENT** (vérifié à 2026-12-30T02:00:30+01:00, format attendu `ACK COORD1 | <ISO> | <id> | vu | tâche confirmée: …`).

- Recherche exacte `coord-20261230-014315-Wdr6` dans `docs/phase1-coord-log.md` : **une seule ligne, un CONNECT** — `| CONNECT | 2026-12-30T01:44:47+01:00 | coord-20261230-014315-Wdr6 | … | EN_ATTENTE_ACK |` (`docs/phase1-coord-log.md:21`). **Aucune ligne `ACK COORD1`** ne cible cet ID.
- Recherche `ACK` dans `docs/phase1-coord-log.md` : 13 occurrences, toutes des mentions « EN_ATTENTE_ACK » / « attente ACK COORD1 » dans des CONNECT — **zéro événement `ACK COORD1` de format `| … | ACK COORD1 | … |`** dans le fichier.
- Recherche `ACK COORD1` dans `docs/coord-log.md` : aucune ligne `type=ACK COORD1` ciblant `coord-20261230-014315-Wdr6` (seules occurrences du fichier : `coord-log.md:24` `type=ACK absent` pour un autre slot, et des CONNECT mentionnant « en attente ACK COORD1 »).
- Conforme à `docs/coord-bootstrap.md:20-21` : sans ACK, la mission n'est pas validée → poursuite de la tâche sûre (repli lecture seule) et signalement ici, **sans blocage**.

## Audit pré-T-016 — infra tests end-to-end (lecture seule)

- **Périmètre** : lecture seule de `vitest.config.*`, `playwright.config.ts`, `e2e/**`, `.github/workflows/`, `package.json` (scripts/dépendances), `AGENTS.md`, `docs/tests-strategy.md`, `docs/phase-4-tests-integration-plan.md`, `README.md`. **Aucun fichier de test ni configuration modifié, aucun commit ; tâche T-016 non touchée** (owner `coord-20261230-013042-0zyw`, statut `EN_COURS` conservé).

### Inventaire de l'infra de test existante

**Suite unitaire Vitest (la seule visée par `npm test`) :**
- Config : `vitest.config.ts:11` `environment: "node"` ; `:14` `exclude: ["**/node_modules/**", "e2e/**", ".next/**"]` avec commentaire `:12-13` explicite (« e2e/ contient les tests Playwright (npm run test:e2e), pas des tests unitaires vitest ») ; alias `@`→`src` (`:5-9`). Pas de `setupFiles`, pas de `coverage`, pas de `testTimeout`.
- Volume : **64 fichiers `src/**/*.test.ts`** (glob + `Measure-Object`) ; **~307 déclarations `it(`/`test(`** (grep -AllMatches). Tous en environnement node, **aucun jsdom, aucun test React, aucun testcontainers** (grep `testcontainers|jsdom|@testing-library|cypress` : seulement mentions docs/AGENTS.md/CLAUDE.md + peer `jsdom` transitif de vitest dans `package-lock.json`). Nature : **unitaire uniquement**.
- Note : `AGENTS.md:41` annonce « 26 fichiers, ~154 tests » → **chiffres périmés** (réel : 64 / ~307).

**Suite end-to-end Playwright (EXISTANTE — point clé de l'audit) :**
- Config : `playwright.config.ts:11` `testDir: "./e2e"` ; `:12` `globalSetup: "./e2e/global-setup.ts"` ; `:14` `workers: 1` (+ `:13` `fullyParallel: false`) ; `:27-36` webServer `npm run start -p 3100` avec `DATABASE_URL`/`SESSION_SECRET` requis ; chromium seul (`:21-26`).
- Dossier `e2e/` : 5 fichiers — `global-setup.ts` (applique `npx drizzle-kit migrate` `:22`, exige `DATABASE_URL` `:13-17` et `SESSION_SECRET` `:18-20`, seed/reset admin `:24-43`), `fixtures.ts`, `connexion.ts` (helper), **2 specs / 3 tests** : `connexion.spec.ts:6,16` (refus identifiants invalides, connexion admin) et `evenement-billet.spec.ts:11` (création événement → vente billet).
- Scripts : `package.json:12` `"test": "vitest run"`, `:13` `"test:e2e": "playwright test"`, `:8` `"build": "next build"`, `:10` `"lint": "eslint ."` ; dépendance `:58` `"@playwright/test": "^1.66.1"`.
- **CI réelle** : `.github/workflows/ci.yml` — 3 jobs : `build` (`:12-28` : audit → lint → test → build), **`e2e` (`:30-67` : service `postgres:17-alpine` `:33-46`, `npx playwright install --with-deps chromium` `:57`, `npm run build` `:58`, `npm run test:e2e` `:61`, upload `playwright-report/` `:62-67`)**, `docker` (`:69-78`). La CI lance donc **déjà des tests end-to-end contre une vraie base Postgres**.
- Aucun Cypress, aucun testcontainers, aucun setup jsdom (grep sans résultat hors docs).
- Documentation existante : `docs/phase-4-tests-integration-plan.md:19,125,154,164` décrit la couche « Tests E2E HTTP réels (Playwright, `npm run test:e2e`, dossier `e2e/`) » ; `README.md:432-455` explique l'exécution locale (`DATABASE_URL` dédiée, `npm run build && npm run test:e2e`) et le job CI.

### Constats — ce qui manque pour T-016

1. **Couverture e2e très mince** : 3 tests / 2 parcours seulement (connexion, événement→billetterie). Non couverts : RBAC/permissions par rôle, store/paiements, anti-surréservation billetterie, API publique, quotas/limites, questionnaires, parcours artiste (ce dernier explicitement annoncé comme futur dans `README.md:455`).
2. **T-016 exige un commit** (« Scénarios + commit », `docs/coord-tasks.md:30`) or **GO COORD1 absent** (voir vérification ACK) et **la tâche appartient à `coord-20261230-013042-0zyw`** → je ne peux ni l'exécuter ni la modifier.
3. **Ambiguïté documentaire AGENTS.md** : `AGENTS.md:41` (et `docs/tests-strategy.md:4-5,11`) impose « Tests unitaires uniquement… pas de base Postgres ni de tests HTTP réels » **sans jamais mentionner la suite Playwright** alors que celle-ci existe et tourne en CI avec une vraie Postgres. La règle porte de fait sur `npm test`/Vitest (`vitest.config.ts:14` exclut `e2e/`), mais un lecteur d'AGENTS.md pourrait croire T-016 en violation de la politique.

### Analyse d'incompatibilité T-016 ↔ politique actuelle

**Incompatibilité réelle : NON, à condition d'interpréter correctement la politique** — il existe **deux suites distinctes** :
- `npm test` (Vitest, env node) = unitaires purs, zéro DB/HTTP → politique AGENTS.md respectée à la lettre (64 fichiers conformes) ;
- `npm run test:e2e` (Playwright, dossier `e2e/`, Postgres dédiée) = end-to-end **déjà prévu, documenté (`docs/phase-4-tests-integration-plan.md:19`) et exécuté en CI** (`ci.yml:30-67`).

T-016 (« scénarios end-to-end ») est donc **compatible avec l'existant** s'il ajoute des specs dans `e2e/`, et **incompatible seulement** s'il s'agit d'ajouter des tests d'intégration DB/HTTP à la suite Vitest (cela enfreindrait `AGENTS.md:41` et `docs/tests-strategy.md:11` « No database queries, no supertest, no browser APIs »). **À trancher par COORD1** (voir `## Questions pour COORD1`, option 1).

### Recommandation

1. **COORD1 tranche l'interprétation** : T-016 = ajout de specs Playwright dans `e2e/` (recommandé) — et met `AGENTS.md:41` à jour pour distinguer « suite Vitest : unitaires uniquement » de « suite Playwright `e2e/` : end-to-end avec base dédiée ».
2. GO ciblé à transmettre à l'owner réel T-016 (`coord-20261230-013042-0zyw`), périmètre fichiers `e2e/*.spec.ts` (+ `e2e/fixtures.ts` si besoin), sans toucher à `src/`.
3. Prioriser les scénarios sur les parcours à risque : anti-surréservation (lien avec l'écart P1 migration 0022), RBAC par rôle, store/paiement.

### Impact

- **Sans GO** (statut actuel) : T-016 reste `EN_COURS` sans livrable, couverture e2e figée à 3 tests ; risque que l'owner inactive soit déclaré `BLOQUE` (précedent T-007/T-010) ; la lecture « tests unitaires uniquement » reste ambiguë dans AGENTS.md.
- **Avec GO (option 1)** : scénarios ajoutables sans nouvelle infra (config, CI, base de test déjà opérationnelles) ; aucun impact sur la suite Vitest ni sur les zones COORD3/Lot30 ; engagement de commit unique sur `e2e/` (hors de mes attributions actuelles).
- **Ce que j'ai livré ici** : pré-travail lecture seule complet (inventaire + analyse) — exécutable par l'owner T-016 sans refaire les découvertes ; aucun code, aucun commit, aucune zone interdite consultée.


## ACK COORD1

**En attente.** Recherche effectuée dans `docs/phase1-coord-log.md` et `docs/coord-log.md` : aucune ligne `ACK COORD1` ciblant `coord-20261230-014315-Wdr6` (impossible : l'ID vient d'être créé). Mission non validée tant que l'ACK n'arrive pas.

## Audit T-015 — Migration données (lecture seule)

- **Périmètre** : `drizzle/*.sql` + `drizzle/meta/*`, `drizzle.config.ts`, `package.json` (scripts `db:*`, `check:migrations`), `src/db/index.ts` (+ lectures `src/db/schema*.ts`), `scripts/check-migrations-journal.mjs`, `scripts/check-schema-migrations.mjs`, `scripts/test-migration.ts`, `scripts/sauvegarde-chiffree.sh`, `docs/phase-4-migration-plan.md`, `docs/phase-4-migration-tests.md`, `docs/audit-schema-migrations-2026-12-28.md`, `docs/migrations-journal.md`. **Lecture seule**, aucun code métier touché, aucun commit. Zones COORD3/Lot30 non consultées.
- **Horodatage** : 2026-12-30T01:49:46+01:00 (début lock `docs/lock-t015-migration-donnees.md`).

### Inventaire migrations

- **33 fichiers SQL** dans `drizzle/` : `0000_neat_darkstar.sql` → `0031_ajoute_audit_log_et_versions.sql` **plus un doublon de numéro `0022`** : `0022_ajoute_page_demandes_amelioration.sql` et `0022_ajoute_previsionnel_billetterie_anti_surreservation.sql`.
- **32 entrées de journal** (`drizzle/meta/_journal.json:4-228`, `idx` 0→31), **32 snapshots** (`drizzle/meta/0000_snapshot.json`→`0031_snapshot.json`). Dernière migration journalisée : `0031_ajoute_audit_log_et_versions.sql`.
- **1 fichier orphelin** (pas d'entrée de journal) : `drizzle/0022_ajoute_previsionnel_billetterie_anti_surreservation.sql`.

### Constats (classés par criticité)

**P1 — Bloquant : migration orpheline, jamais appliquée par `drizzle-kit migrate`.**
- Preuve (exécution réelle) : `node scripts/check-migrations-journal.mjs` → exit 1, « Fichiers SQL sans tag correspondant dans le journal (1) : 0022_ajoute_previsionnel_billetterie_anti_surreservation » ; `npx tsx scripts/test-migration.ts` (audit statique) → ÉCHEC identique (`scripts/test-migration.ts:157-163`).
- Contenu **unique** à ce fichier (`drizzle/0022_ajoute_previsionnel_billetterie_anti_surreservation.sql:1-12`) : types enum `profil_organisation`, `statut_billet`, table `parametres_financiers`, colonnes `billets.statut`, `billets.rang_liste_attente` — seules occurrences dans tout `drizzle/` (grep).
- Or le schéma TS les déclare : `src/db/schema-metier.ts:937-943` (`parametres_financiers`, `profil_organisation`), `src/db/schema-metier.ts:219-220` (`billets.statut`, `rang_liste_attente`).
- Conséquence : une base neuve provisionnée par le service `migrate` (`docker-compose.yml:17`, consommé aux lignes 118/136/162) **n'aura ni `parametres_financiers` ni ces colonnes** → erreurs applicatives à l'usage des fonctionnalités prévisionnel de trésorerie / anti-surréservation, sur le registre central comme sur chaque nouveau conteneur client (D24/D25).
- L'entrée de journal **n'a jamais existé** (pas seulement supprimée) : `git log -S "previsionnel_billetterie" -- drizzle/meta/_journal.json` → aucun commit ; le fichier est arrivé commité sans entrée via `694b881` « Prévisionnel de trésorerie, liste d'attente billetterie et anti-surréservation (#38) ».
- Déjà signalé comme « Constats à traiter avant go-live n°1 (bloquant) » dans `docs/phase-4-migration-plan.md:54-64`, **toujours non corrigé** sur la branche.

**P2 — Dérive de type si le journal est corrigé « tel quel ».**
- `billets.statut` est `text("statut")` côté TS (`src/db/schema-metier.ts:219`) alors que le SQL orphelin crée une colonne **enum** `statut_billet` (`drizzle/0022_..._anti_surreservation.sql:2,11`). Journaliser le fichier en l'état créerait une divergence TS/DB ; un `drizzle-kit generate` ultérieur demanderait une reconversion de colonne (ALTER TYPE non additif, interdit par la règle additive). À trancher avant correction (aligner TS ou SQL).
- Collision de snapshot : le préfixe du doublon est `0022`, déjà utilisé par `drizzle/meta/0022_snapshot.json` (journalisé pour l'autre `0022`) → on ne peut pas simplement ajouter une entrée de journal : la correction passe par une **nouvelle migration `0032_*`** reprenant le contenu, puis retrait du fichier orphelin (jamais appliqué nulle part, cf. règle `docs/phase-4-migration-plan.md:61-64`), après vérification de l'état réel des bases existantes (`parametres_financiers` présent ou non dans `information_schema`).

**P2 — Documentation de conformité périmée (faux gage).**
- `docs/audit-schema-migrations-2026-12-28.md:36` affirme « 32 fichiers `.sql`… **Aucun fichier SQL orphelin** ni entrée de journal sans fichier » : faux depuis la PR #38 (33 fichiers, 1 orphelin). Le document est cité comme preuve d'absence d'écart (`docs/phase-4-migration-plan.md:45-47`).

**P2 — Les garde-fous ne tournent pas en QA/CI.**
- `scripts/run-qa.mjs` ne référence ni `check:migrations` ni `test-migration.ts` (grep sans résultat) ; aucun workflow `.github/workflows/` n'existe dans le dépôt. Résultat : l'état rouge du contrôle journal n'est détecté que si quelqu'un le lance à la main.

**P3 — Journal : horodatages `when` non monotones.** `drizzle/meta/_journal.json:160-171` (idx 23 `1798376220438` < idx 22 `1798388867299`) et idx 26/27/29 ; sans impact (application par `idx`/ordre de liste), constaté `docs/migrations-journal.md:2` et `docs/audit-schema-migrations-2026-12-28.md:37-43`.

**P3 — Variable de test non documentée.** La phase dynamique exige `DATABASE_URL_TEST` (`scripts/test-migration.ts:291-293`) mais `.env.example` ne déclare que `DATABASE_URL` (ligne 4) → gap documentaire au regard de la règle « toute nouvelle variable va dans `.env.example` » (AGENTS.md).

**Conformité « une migration appliquée ne se modifie jamais » : respectée à date.**
- `git log --diff-filter=M -- drizzle/*.sql` → **0 résultat** (aucun fichier SQL de migration modifié dans l'historique) ; `git status --porcelain` → aucune entrée `drizzle/` modifiée/supprimée dans le working tree.
- Migrations additives uniquement : audit statique `scripts/test-migration.ts:62-76,179-194` (détection DROP/TRUNCATE/DELETE/ALTER COLUMN destructif) → **0 violation** (le seul écart signalé est l'orphelin).

**Couverture du plan de rollback : présente et détaillée.**
- Plan documenté : `docs/phase-4-migration-plan.md:167-213` — Cas A (échec pendant application, transaction par migration), Cas B (annulation = restauration de sauvegarde, jamais de `DROP` manuel), Cas C (rollback du code, base conservée, grâce à la stratégie additive), vérification post-rollback `:199-205` ; procédure go-live `:141-153` ; risques `:157-165`.
- Outils : `scripts/sauvegarde-chiffree.sh` (sauvegarde chiffrée avant migration), `scripts/test-migration.ts:358-366` (rollback simulé : suppression de la base de test puis réapplication depuis zéro), garde-fous 3 cycles à blanc `docs/phase-4-migration-tests.md:15-18`.
- **Limites** : pas de down-migration native (admis, `docs/phase-4-migration-plan.md:36-38`) ; la phase dynamique du script n'a **pas** été exécutée ici (`DATABASE_URL_TEST` absent, `scripts/test-migration.ts:404-410`) ; le rollback réel (restauration) reste une procédure manuelle non répétée automatiquement. **Données perdues irréversibles** : aucun mécanisme ne protège d'une perte si la sauvegarde d'avant migration n'a pas été vérifiée — d'où l'obligation de la vérification de restauration (`docs/phase-4-migration-plan.md:143-145`).

**Risques D12–D25 liés aux migrations.**
- **D24/D25** (`README.md:80-85`) : conteneur + base dédiés par client ⇒ N bases à migrer, chacune par son service `migrate` (`docker-compose.yml:118,136,162`) : chaque déploiement client reproduira l'écart P1 tant qu'il n'est pas corrigé, et le rollback est à répéter par client (restauration individuelle).
- **D13** (`README.md:72-73`) : repli non bloquant — l'absence silencieuse d'une table orpheline s'inscrit dans une philosophie de dégradation cachée : risque que le défaut P1 ne soit vu qu'en production via `erreurs_application` (D12, `README.md:70-71`) plutôt qu'au provisioning.
- Aucun risque D15/D16/D18/D19/D21/D22 spécifiquement migration identifié.

**Écarts schéma ↔ migrations (additives manquantes) : 1 seul, couvert par le P1.**
- Audit existant `docs/audit-schema-migrations-2026-12-28.md:13-25` : 76 tables / 75 FK / 30 enum, **0 écart structurel** — cohérent avec mon inventaire (`pgTable` : 44 dans `schema-metier.ts`, 19 dans `schema.ts`, 1 dans `schema-webhooks.ts`, le reste dans `schema-audit.ts`, 64 définitions repérées), **hors** `parametres_financiers` qui n'existe que dans le fichier orphelin. Aucune autre migration additive manquante détectée.

**Scripts de migration/rollback présents** : pas d'ETL de migration de données métier existant (livrable Phase 4 « Nettoyage et mapping des données sources » toujours `À faire`, `docs/phase-4-migration-tests.md:24`). Existant : `scripts/test-migration.ts` (audit statique + test dynamique), `scripts/check-migrations-journal.mjs`, `scripts/check-schema-migrations.mjs`, `scripts/sauvegarde-chiffree.sh` (restauration = rollback), `scripts/purger-client.sh`, `src/scripts/purger-donnees-temporaires.ts`. Aucun script « down » SQL — conforme au plan (rollback = restauration de sauvegarde).

**Audit de config** : `drizzle.config.ts:4-9` liste bien les 4 schémas (`schema.ts`, `schema-metier.ts`, `schema-webhooks.ts`, `schema-audit.ts`), `out: ./drizzle`, `dialect: postgresql` — cohérent avec `src/db/index.ts:3-8` qui agrège les mêmes modules. `drizzle.config.ts:13` utilise `DATABASE_URL!` non validé (erreur obscure si absente au lancement de `db:generate`/`db:migrate` — mineur). `package.json:14-32` : `db:generate`, `db:migrate`, `db:studio`, `db:seed`, `db:seed-demo`, `db:creer-admin`, `db:creer-editeur`, `check:migrations` — rien manquant côté scripts ; `src/db/index.ts:13-39` : proxy lazy + `fermerDb()` d'arrêt propre, aucune logique de migration embarquée (bien séparée : migrations hors process applicatif).

### Risques

1. Provisioning de bases neuves incomplet (P1) — fonctionnalités prévisionnel/anti-surréservation en échec, détecté tardivement.
2. Correction bâclée du journal qui créerait une divergence enum/text (P2) ou une migration non transactionnelle.
3. Faux gage de conformité documentaire (P2) → une future relecture s'appuierait sur un audit périmé.
4. Absence de garde-fou automatique (P2) → régression possible sans détection.
5. Rollback entièrement dépendant de la qualité d'une sauvegarde non répétée en test (P3 structurel).

### Recommandations (à GO COORD1, aucune exécutée ici)

1. **Avant go-live** : vérifier l'état réel des bases (`parametres_financiers` dans `information_schema`), puis créer une migration **`0032_*`** reprenant le contenu du `0022` orphelin (`db:generate` depuis les schémas TS ou SQL déplacé), ajouter l'entrée de journal + snapshot correspondants, retirer le fichier orphelin ; `npm run check:migrations` + `npx tsx scripts/test-migration.ts` doivent passer au vert.
2. Trancher l'alignement `billets.statut` (text TS vs enum SQL) **avant** cette génération.
3. Corriger `docs/audit-schema-migrations-2026-12-28.md:36` (ou marquer « périmé au … »).
4. Brancher `check:migrations` + audit statique de `test-migration.ts` dans `scripts/run-qa.mjs` (et la CI décrite dans AGENTS.md).
5. Ajouter `DATABASE_URL_TEST` (commenté, optionnel) à `.env.example`.
6. Maintenir la sauvegarde vérifiée avant chaque exécution (Cas B) et rejouer un cycle dynamique avec `DATABASE_URL_TEST` sur staging.

### Statut ACK

**ACK COORD1 absent** — mission non validée (recherche `docs/phase1-coord-log.md` / `docs/coord-log.md` sans ligne ACK ciblant `coord-20261230-014315-Wdr6`). Aucune correction appliquée (lecture seule), aucun commit.

### Prochaine action sûre

Attendre l'ACK COORD1, puis (si GO) traitement du P1 en session séparée avec périmètre explicite `drizzle/0032_*` + `drizzle/meta/_journal.json` + retrait du fichier orphelin — en attendant : ne rien modifier de l'état des migrations.

## Standby

- **Heure de vérification** : 2026-12-30T02:04:37+01:00.
- **Résultat** : `ACK COORD1` **absent** pour `coord-20261230-014315-Wdr6` (relecture de `docs/phase1-coord-log.md` et `docs/coord-log.md` : aucune ligne `ACK COORD1 | <ISO> | coord-20261230-014315-Wdr6 | vu | tâche confirmée: …` ; seules les occurrences « en attente ACK COORD1 » / `type=ACK absent` d'un autre slot). Réexamen de `docs/coord-tasks.md` : **0 tâche `A_FAIRE` non lockée** (T-004/T-005/T-010 `BLOQUE`, T-007 `BLOQUÉ`, T-016 `EN_COURS` owner `coord-20261230-013042-0zyw`, tous les autres `FAIT`) ; T-016 inchangée (`EN_COURS`), T-015 `FAIT` (la mienne).
- **Prochaine action sûre** : aucun lock actif de ma main (`docs/lock-t015-migration-donnees.md` et `docs/lock-T-015.md` → libérés) → rester en standby : en attente d'un ACK COORD1 / d'une tâche `A_FAIRE` non verrouillée compatible ; aucun GO reçu → aucune écriture au-delà des fichiers de coordination, aucun commit, aucune question posée.
