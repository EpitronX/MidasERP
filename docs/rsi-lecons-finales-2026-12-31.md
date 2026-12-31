# Leçons RSI finales — 2026-12-31 (COORD-A1)

## Contexte

- Branche : `phase-2-conception-design` (HEAD `fe243d6` puis commits locaux).
- QA locale verte : `lint` 0 erreur, `test` 738/738, `tsc --noEmit` 0, `build` 0.
- Stashes : 0 (déjà purgés par l'automatisation avant intervention).
- Working tree volatile : daemon de coordination actif, recrée des fichiers d'état ; ne pas supprimer en boucle.

## Leçons

1. **Ne pas supposer l'état du working tree** : le daemon réécrit `docs/coord-automation-state.json`, `docs/coord-status.md`, `docs/phase1-coord-log.md`, `docs/phase1-coord-registry.md` en continu. Toute suppression manuelle de fichiers d'état est annulée en quelques secondes.
2. **QA d'abord** : toujours exécuter `lint → test → tsc → build` avant de committer ; baseline confirmée verte (738 tests).
3. **Commits atomiques** : privilégier des blocs cohérents (scripts, politiques, état) plutôt qu'un méga-commit ; éviter d'inclure des fichiers d'état volatils.
4. **Stashes** : vérifier `git stash list` dans le dépôt principal ET les worktrees ; ici 0 partout.
5. **Windows** : utiliser `npm.cmd`/`npx.cmd` exclusivement ; `tail` n'existe pas en PowerShell (utiliser `Select-Object -Last`).
6. **Locks** : `LOCK-cleanup` conservé ; ne pas supprimer de locks sans vérification du heartbeat propriétaire.
7. **Bruit local** : ignorer via `.gitignore` (`docs/locks-archive/`, `*.log`, `null`, `next-env.d.ts`, etc.) ; supprimer les fichiers parasites racine (`UsershjAppDataLocalTempdlq-test.md`) sans les committer.

## Statut

- Bootstrap COORD-A1 effectué (ID `coord-20261231-061235-980s`).
- Étape 1 (stashes) : rien à purger.
- Étape 2 (commits) : commits atomiques tentés sur la branche ; daemon actif rend l'index instable.
- Étape 3 (T-096) : ce document.
- QA 4/4 verte.
- Rapport final consigné dans `docs/phase1-coord-log.md`.
