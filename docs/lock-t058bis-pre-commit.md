# Lock T-058bis — pre-commit sans tsc global + garde-fou marqueurs

- id : coord-20261230-220500-t058bis (GO COORD1, P1 infra qualité)
- tâche : T-058bis — retirer le typecheck global du hook `pre-commit` et bloquer
  les commits contenant des marqueurs de conflit
- fichiers cibles : `.husky/pre-commit`, `lint-staged.config.js`, ce lock
- pris : 2026-12-30T22:05:00+01:00
- statut : libéré (livraison commitée, cf. section « Libération »)

## Correctifs (décisions COORD1 Q1–Q4)

- **Q1 GO RETRAIT** : `node scripts/tsc-staged.mjs` retiré de la chaîne
  pré-commit (via `lint-staged.config.js`, seule voie d'exécution du hook).
  Un `tsc --noEmit` global au commit était bloqué par le WIP d'autrui en
  environnement multi-sessions. Le typecheck global est délégué à la QA
  obligatoire (lint → test → tsc → build) avant commit — noté en commentaire
  dans le hook. `scripts/tsc-staged.mjs` reste versionné (CI/appel manuel).
- **Q2 GARDE-FOU marqueurs** : en tête du hook, avant `npx lint-staged`,
  `grep -lE '^(<{7}|>{7})( |$)'` sur **les seuls fichiers stagés**
  (`git diff --cached --name-only --diff-filter=ACM -z | xargs -0 -r grep …`) ;
  hit → fichiers listés + « marqueur de conflit détecté — nettoyer avant
  commit » + `exit 1`. Aucun fichier stagé → contrôle ignoré. Un scan
  repo-wide serait bloqué par des artefacts tiers hors périmètre.
- **Q3 ABANDON BIOME CONFIRMÉ** : `.lintstagedrc.json` définitivement supprimé
  (commit `54e0918`) ; ESLint + Prettier (`lint-staged.config.js`) font foi,
  conforme AGENTS.md. Ni Biome ni `vitest related` en pré-commit.
- **Q4 CONFIRMÉ** : aucun ` D` résiduel pour `.lintstagedrc.json`
  (`git ls-files` vide, absent du disque et de l'arbre HEAD) ; aucune tâche
  active de `docs/coord-tasks.md` ne réclame sa restauration (les mentions
  historiques de `docs/conflits.md` et rapports sont antérieures à T-058).

## Preuves (ÉTAPE 3)

- QA complète avant commit : `npm run lint` EXIT=0 · `npm test` 78 fichiers /
  638 tests OK · `npx tsc --noEmit` EXIT=0 · `npm run build` EXIT=0.
- Garde-fou (a) : fichier stagé contenant `<<<<<<< test` → `git commit` refusé,
  exit 1, message « marqueur de conflit détecté — nettoyer avant commit »
  (captures dans le rapport T-058bis).
- Garde-fou (b) : déstagement + suppression du fichier jetable, index propre.
- Garde-fou (c) : commit normal des3 fichiers cibles → exit 0.

## Libération

- statut : libéré — livré par le commit
  `fix(qualite): T-058bis — pre-commit sans tsc global + garde-fou marqueurs (GO COORD1)`
  (hash : cf. rapport de livraison T-058bis ; pathspec strict des3 fichiers).
