# Lock T-058 — lint-staged / pre-commit

- id : coord-20261230-214900-t058 (GO COORD1, P1 infra qualité)
- tâche : T-058 — réparer la lecture de la config lint-staged et supprimer le stash destructeur du hook `pre-commit`
- fichiers cibles : `lint-staged.config.js`, `.lintstagedrc.json` (suppression trackée), `.husky/pre-commit`, ce lock
- pris : 2026-12-30T21:49:00+01:00
- statut : libéré (livraison commitée, cf. section « Libération »)

## Diagnostic (ÉTAPE 1)

- `.lintstagedrc.json` était **supprimé du disque mais toujours tracké** (` D` non stagé) :
  `lint-staged` le retrouve via `git ls-files --cached --others` et échoue à chaque
  commit avec `✖ Failed to read config from file ".lintstagedrc.json"` (ENOENT).
- `stash: true` par défaut : à chaque commit lint-staged créait un backup
  (`stash create`/`store`, puis `stash push --keep-index` quand des changements
  non stagés coexistent) et le réappliquait (`stash apply --index`) en fin de run.
  En environnement multi-sessions, un commit concurrent entre le push et l'apply
  provoquait un conflit d'application → marqueurs `<<<<<<<` / `>>>>>>> stash`
  (forme mangée `> > > > > > > stash`) réintroduits dans les fichiers puis commités
  (incidents `78d0bc7`, `fbeceda` documentés dans `docs/coord-*.md`).

## Correctif (ÉTAPE 2)

- Suppression trackée de `.lintstagedrc.json` : une seule source de config,
  `lint-staged.config.js` (ESM, `export default`, cohérent avec `"type": "module"`).
- `.husky/pre-commit` : `npx lint-staged --no-stash` — plus aucun push ni apply de
  stash, donc plus de marqueur possible. Les fichiers partiellement stagés restent
  protégés par le mécanisme de patch interne (`.git/lint-staged/<runId>`).
- Les options (`stash`, `concurrent`…) ne peuvent pas vivre dans le fichier de
  config : toutes les clés y sont traitées comme des motifs et feraient échouer
  `validateConfig` — d'où le flag CLI dans le hook.

## Preuves (ÉTAPE 3)

- Avant : `npx lint-staged --debug` → `Failed to read configuration from
C:/projets/MidasERP/.lintstagedrc.json ... ENOENT` + `stash: true`.
- Après : run sur fichier `.md` stagé jetable (stagé puis déstagé, jamais committé) →
  `EXIT=0`, `Successfully loaded config from lint-staged.config.js`, aucune ligne
  ENOENT, `Preparing lint-staged…` (au lieu de `Backing up original state…`),
  stash list 5 → 5 entrées, 0 artefact `> > > > > > > ` dans l'arbre,
  hash `src/lib/auth.ts` et `docs/coord-log.md` identiques avant/après.

## Libération

- statut : libéré (2026-12-30T21:58:51+01:00) — livré par le commit `54e0918`
  `fix(qualite): T-058 lint-staged — lecture config sans stash destructeur (GO COORD1)`
  (4 fichiers : `.lintstagedrc.json` supprimé, `lint-staged.config.js` ajouté,
  `.husky/pre-commit` avec `--no-stash`, ce lock). Hook observé à ce commit :
  `Skipping backup because --no-stash was used`, 0 erreur de config, exit 0.
