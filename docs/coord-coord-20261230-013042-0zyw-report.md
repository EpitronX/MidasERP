# Rapport coord-20261230-013042-0zyw

## Identification
- id: coord-20261230-013042-0zyw ; début: 2026-12-30T01:30:42+01:00 ; statut: actif
- mission: T-016 — audit P1 lecture seule infrastructure de tests (tests d'intégration / scénarios end-to-end)
- état: audit TERMINÉ, T-016 à passer FAIT, en attente ACK COORD1 avant tâche suivante

## Confirmation des interdictions
- Aucune question à l'utilisateur, aucun outil question, canal unique : COORD1 (section « Questions pour COORD1 » ci-dessous).
- Hors rapport/heartbeat/registry/log : aucune édition (audits lecture seule uniquement).
- Zones interdites : batch2 RGPD/GED COORD3 (contacts/*, documents/[id]) ; Lot30 (prospection/, support/, vitrine-informations/, webhooks/abonnements/, webhooks/universign/).
- Pas de commit bruit (FIX_REPORT.md, next-env.d.ts, null, stderr.txt, stdout.txt, tsconfig.tsbuildinfo, scripts/*.diff).
- Windows : npm.cmd / npx.cmd uniquement ; pas de code métier sans GO COORD1 ; QA avant commit ; jamais main ; jamais force push.

## Journal (horodatages locaux +01:00)
- 01:30 — ID généré ; gate RAM `wmic OS get FreePhysicalMemory` = 5222420 KB (> 2500000 → 15 slots autorisés)
- 01:30 — bootstrap lu : `docs/coord-bootstrap.md` (le fichier `phase1-coord-bootstrap.md` du prompt n'existe pas)
- 01:31 — enregistrement : heartbeats `docs/phase1-heartbeat-coord-20261230-013042-0zyw.md` + `docs/heartbeat-coord-20261230-013042-0zyw.md` (double convention), rapport initial, ligne registre `docs/coord-registry.md` (ligne 37), ligne `CONNECT` `docs/coord-log.md` (ligne 44)
- 01:35 — vérif ACK COORD1 : ABSENT (première vérification)
- 01:40 — tâche T-015 (première A_FAIRE) : prise par un autre enfant entre lecture et réservation → aucune écriture (garde respectée), bascule sur T-016
- 01:42 — T-016 réservée : ligne passée EN_COURS owner coord-20261230-013042-0zyw + lock `docs/lock-t016-tests-integration.md`
- 01:43-01:55 — audits lecture seule (voir Faits/Preuves) ; calibration : technicien local qwen2.5-coder:14b-instruct-q3_K_M en échec (1 réponse inutilisable, puis erreur `model ... not found` = Ollama indisponible) ; @architect modèle par défaut en échec (`Free usage limit reached`) ; bascule finale @architect + opencode-go/mimo-v2.6-flash
- 01:50 — QA séquentielle : lint PASS / test PASS (64 fichiers, 357 tests, 2.48 s) / tsc --noEmit PASS / build PASS (2 warnings préexistants)
- 01:56 — 2ᵉ vérif ACK : TOUJOURS ABSENT ; T-016 + lock intacts, aucun lock concurrent ; nouvelle activité frère : T-018 prise par coord-20261230-004111-3ouu, lock T-017 créé
- à consigner : commit du présent rapport (hash ci-dessous)

## Méthode / threads
Audit délégué en threads dédiés (1 fichier/module par thread, lecture seule) ; git séquentiel ; aucun code modifié.

## Faits / Preuves — Audit P1 T-016

### Périmètre audité
`vitest.config.ts`, `package.json` (scripts), `playwright.config.ts`, `e2e/` (5 fichiers), `scripts/test-integration.ts` (854 lignes), `scripts/test-migration.ts`, `.github/workflows/ci.yml`, `docs/phase-4-tests-integration-plan.md`, inventaire `src/**/*.test.ts`.

### État des lieux (preuves)
- Tests unitaires : **64 fichiers / 357 tests** (Vitest 5.1.2, env node, zéro I/O réelle) — les chiffres « 26 fichiers, ~154 tests » de `docs/phase-4-tests-integration-plan.md` l.11, `docs/tests-strategy.md` et AGENTS.md sont **datés** → P2 drift documentaire.
- E2E Playwright : **2 specs / 3 tests** (`connexion.spec.ts` ×2, `evenement-billet.spec.ts` ×1), helpers `e2e/connexion.ts`, fixtures `e2e/fixtures.ts` (mot de passe admin commité en clair `e2e-admin@midaserp.test` / `mot-de-passe-e2e-de-test-1234`, fixtures.ts:4).
- CI (`.github/workflows/ci.yml`, seul workflow) : job `build` = npm ci → npm audit --audit-level=high → lint → test → build ; job `e2e` (needs build) = Playwright chromium + service postgres:17-alpine, base dédiée `midaserp_e2e`, `npm run test:e2e` **exécuté en CI** ; job `docker` push:false. Déclencheurs : push sur main + pull_request uniquement.
- `scripts/test-integration.ts` : phase 1 audit statique (existence routes + schémas zod) + phase 2 dynamique sur `DATABASE_URL_TEST` dédiée (création base, migrations, 5 scénarios au niveau SQL, DROP final) ; **jamais exécuté en CI, aucun npm script** — alors que le plan l.123-124 affirme « tourne en CI sans base de données » → **constat faux** (P2).
- Même constat pour `scripts/test-migration.ts` et `scripts/test-performance.ts` (ni npm script, ni CI) ; les scripts `check:env` / `check:migrations` / `check:api` non plus.
- Branche : courante `phase-2-conception-design` (3 commits en avance sur origin) ; **`phase-2-conception-28` n'existe pas** (git branch -a) ; seule proche : `origin/audit/phase1-2026-12-28`.
- Livrables T-016 déjà commités par le passé : `c7f8e0f` (plan + script test-integration), `28dd31e` (test-migration), `193a3e5` (test-performance), `65d8899` (specs Playwright).

### Constats P1
1. **P1-SÉCURITÉ — `e2e/global-setup.ts` sans garde-fou « base de test »** (l.13-17, 22, 31-42) : contrairement à `scripts/test-integration.ts:701-731` (refus si `DATABASE_URL_TEST === DATABASE_URL`, nom doit contenir « test », refus nom « prod »), le setup E2E applique les migrations sur **n'importe quelle** `DATABASE_URL` et **crée/réinitialise un compte administrateur au mot de passe connu** (hash upsert, force role/actif). Exécution avec une `DATABASE_URL` de production exportée = migrations hors cycle de déploiement + backdoor admin devinable. Le repli `""` (playwright.config.ts:33-34) retarde le diagnostic.
2. **P1-ROBUSTESSE — `scripts/test-integration.ts`** : (a) protection prod = égalité de chaîne seule (l.702-705) ; si `DATABASE_URL` absente → aucune vérification d'hôte (nomBaseProduction=null l.732-735) ; (b) `DROP` destructif en **début** d'exécution (l.756) sans vérification d'appartenance + `pg_terminate_backend` (l.211) ; (c) échec du `DROP` final **avalé silencieusement** (l.791-793) → le script peut rapporter SUCCÈS alors que la base de test survit (contre critère d'acceptation n°3 du plan l.138-139) ; (d) aucune connexion timeout (`postgres(...)` l.208, 225, 759 sans connect_timeout/statement_timeout) → blocage possible indéfini.
3. **P1-COUVERTURE — E2E de S-001…S-004 = 0/4** : le tableau du plan (l.28-31) les marque « Données + E2E » mais aucune spec store/module/signalement n'existe dans `e2e/` ; la narration du plan (l.21-22 « si nécessaire ») et l'affirmation l.62-64 (WASM « couvert par les E2E Playwright ») sont fausses → incohérence plan/réalité. Décision de périmètre (écrire les specs OU amendé le plan) → **GO COORD1 requis**.

### Constats P2
- Aucun npm script `test:integration` ni branchement CI de l'audit statique (plan non tenu).
- Pas de `globalTeardown`/nettoyage E2E : événements/billets s'accumulent si base non dédiée (pollution), critère plan l.138-139 non tenu côté Playwright.
- `reuseExistingServer: !CI` (playwright.config.ts:30) : serveur stale local réutilisé silencieusement → faux résultats hors CI.
- Replis `""` sur DATABASE_URL/SESSION_SECRET (playwright.config.ts:33-34) : diagnostic retardé.
- `test-integration.ts` : garde négative S-003 « soumission sans charte → 400 » non simulée (plan l.76-78) ; SQL `sql.unsafe` interpolé partout (dette, injection nulle en pratique) ; audit statique par `includes("export const X ")` (l.165) fragile ; UPDATE bulk `audit_log` (l.678) au lieu de ciblé.
- Drift documentaire : « 26 fichiers / ~154 tests » (plan l.11, tests-strategy.md, AGENTS.md) → réalité 64/357.

### Constats P3
- Assertions faibles : `toContainText("25")` (evenement-billet.spec.ts:30) au lieu de `"25 €"` ; h1 générique comme preuve de login (connexion.spec.ts:18) ; `p[role='alert']` au lieu de `getByRole("alert")` (connexion.spec.ts:12).
- Couplage strict aux libellés FR exacts (conventionnel au projet, à documenter comme contractuel).
- `NOMBRE_MIN_TABLES = 70` figé (test-integration.ts:51) ; `traite_par` UUID sans FK (risque futur silencieux).

### Couverture vs plan (tableau)
| Scénario | Niveau données (test-integration.ts) | E2E Playwright |
|---|---|---|
| S-001 commande→paiement→remboursement | ✔ complet + garde 409 | ABSENT |
| S-002 activation module→exécution | ✔ (hors sandbox WASM, acté) | ABSENT |
| S-003 soumission→revue→approbation | ✔ sauf garde 400 charte | ABSENT |
| S-004 signalement→résolution | ✔ + garde enum | ABSENT |
| S-005 migration→intégrité | ✔ (schéma + données) | hors périmètre (script) |
Verdict : 5/5 au niveau données, 0/4 en E2E store, 1 garde négative manquante.

### QA (preuve DoD — exécutée par @architect+Go, lecture/exécution seule)
| Étape | Verdict |
|---|---|
| npm.cmd run lint | PASS (0) |
| npm.cmd test | PASS — 64 fichiers / 357 tests / 2.48 s |
| npx.cmd tsc --noEmit | PASS (0) |
| npm.cmd run build | PASS — 2 warnings préexistants (auth.ts crypto→Edge Runtime ; chatter/[id]/pieces-jointes path.join) |
Verdict global : 🟢 QA VERT. Aucun fichier modifié, aucun git pendant la QA.

### GO / garde-fous applicables
- `docs/business-go-matrix.md` L6 : GO « correctifs ciblés + tests + QA + docs » sous garde-fous COORD1 ; L21 aucun commit sans QA verte ; L17 pas de push main/force push ; L19 aucun secret en code/log ; L30-32 ambiguïté → garde sûre + `docs/conflits.md` + rapport.
- `docs/conflits.md` : muet sur T-016/tests (seule entrée : lot 30).
- Aucun REFUS documenté sur les tests.

## Questions pour COORD1
- **Q1 — ACK COORD1 absent** : vérifié 2 fois (après CONNECT 01:30, puis 01:56) ; aucune ligne ACK COORD1 ne me cible. Conformément au protocole : aucune attente bloquante, tâche sûre poursuivie (audit lecture seule). Demande : ACK + validation de la fermeture T-016.
- **Q2 — Branche de commit** : ma consigne cite `phase-2-conception-28` mais cette branche **n'existe pas** (`git branch -a`) ; la branche courante et utilisée par tous les pairs est `phase-2-conception-design` (+3 vs origin). Défaut sûr appliqué : **commit atomique du seul présent rapport sur `phase-2-conception-design`** (jamais main, jamais force push, aucun switch de branche car l'arbre est partagé avec des enfants actifs). Recommandation : confirmer ce branchement ou fournir le nom réel de la branche cible.
- **Q3 — GO demandés (aucun code écrit en attendant)** : (a) P1 : garde-fous « base test » miroir de test-integration.ts:701-731 dans `e2e/global-setup.ts` + revue du mot de passe commité ; (b) P1 : comparaison d'hôtes, timeouts de connexion, échec de DROP signalé dans `scripts/test-integration.ts` ; (c) arbitrage S-001…S-004 : écrire les specs store OU amendé du plan (colonne E2E) ; (d) câblage npm script `test:integration` + job CI de l'audit statique ; (e) mise à jour des chiffres 26/154 → 64/357 dans plan/tests-strategy/AGENTS.md.
- **Q4 — T-015 incohérente** (hors périmètre, non touchée) : statut EN_COURS mais owner libre, avec 2 locks à placeholders (`lock-T-015.md`, `lock-t015-migration-donnees.md`) ; un autre enfant (3ouu) semble en pré-analyse. À arbitrer.
- **Q5 — Préfixe `phase1-` obsolète** (commit c6b8b89) : heartbeats créés dans les deux conventions pour robustesse ; nettoyage à votre convenance. Mon `CONNECT` est bien dans `docs/coord-log.md`.
- **Q6 — Disponibilité outillage** : Ollama `qwen2.5-coder:14b-instruct-q3_K_M` → `model not found` (2 threads en échec) ; modèle par défaut @architect → `Free usage limit reached` ; bascule active sur `opencode-go/mimo-v2.6-flash`. Impact : techniciens locaux indisponibles tant que le modèle n'est pas (re)chargé.

## Prochaine action sûre
- T-016 → FAIT + lock libéré (après commit) ; **aucune tâche A_FAIRE réellement libre** (T-015/T-017/T-018 lockés ou pris par d'autres) ; en attente ACK COORD1 + affectation. Aucune modification hors rapport/heartbeat/registry/log/coord-tasks/lock.

## Commit
- (à remplir par COORD/COORD1 après exécution : `git add docs/coord-coord-20261230-013042-0zyw-report.md` uniquement, message `docs(coord): rapport audit P1 T-016 tests integration (coord-20261230-013042-0zyw)`)
