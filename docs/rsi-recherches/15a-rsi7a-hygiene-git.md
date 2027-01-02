# R19 — RSI7a Hygiène Git (branches/stashes/workflow) — Recherche en ligne

**Date** : 2027-01-02  
**Périmètre** : MidasERP (git only) + coord-system (git only)  
**Auteur** : sous-agent RSI7a (lecture seule sauf 2 docs + migration-dryrun.yml)

## Axe 1 — Nettoyage sûr des branches mergées (vérification avant suppression)

**Question** : comment supprimer des branches sans perdre de travail, en distinguant "mergée" de "squash-mergée" ?

**Synthèse (sources)** :
- `git branch --merged <base>` liste les branches dont le tip est atteignable depuis la base ; `--no-merged` l'inverse. C'est le signal sûr pour une vraie fusion (merge commit / fast-forward). Une branche listée par `--merged` peut être supprimée avec `git branch -d` sans perte de contenu (Git refusera sinon). (git-scm.com docs git-branch ; Pro Git "Branch Management")
- **Piège squash-merge** : après un squash merge, les commits originaux ne sont pas ancêtres de main → `--merged` ne liste PAS la branche, et `git branch -d` refuse. C'est voulu (pas une preuve que le contenu manque). Mais l'inverse n'est pas sûr non plus : il faut une preuve de contenu (diff/merge-tree) avant un `-D`. (You’ve Been Haacked 2025-04-17 ; Baeldung 2024-10-21 ; git-safety-net SKILL.md)
- Pour les branches **remote** : `git branch -r --merged origin/main` puis filtrer les branches protégées (`main`, `develop`, `HEAD`) avant `git push origin --delete <name>`. Noter le SHA avant suppression = réversibilité (le commit reste joignable par SHA tant que non GC côté remote/prune local). (Baeldung ; StackOverflow 6127328 ; PullPanda 2025-11-18)
- `git push --delete` ne supprime que la ref distante ; il ne touche pas les objets. La récupération reste possible via le SHA si connu (et côté local via reflog/fsck). (git-scm.com git-branch)

**Décision appliquée (RSI7a)** : suppression uniquement des branches **remote `--merged origin/main`** (preuve d'ancestry). Les branches **non mergées** ne sont JAMAIS supprimées — proposition au rapport. Pour `phase-2-conception-design` (local+remote) : non listée merged et contient 2 commits non sur main (de10b03, 25964c6) → **NE PAS supprimer** malgré mention historique R8 (la ref actuelle a divergé après le merge e81e513).

## Axe 2 — Sécurité du `git stash drop` (audit avant suppression, réversibilité)

**Question** : un stash droppé est-il récupérable ? comment auditer avant drop ?

**Synthèse (sources)** :
- `git stash` crée des commits réels (état working tree + index) référencés par `refs/stash` ; les entrées plus anciennes sont dans le reflog de `refs/stash`. `drop` supprime l'entrée de la liste (la ref/reflog entry) mais **pas immédiatement les objets**. (git-scm.com git-stash ; GitDesktop "Recovering a dropped stash")
- Récupération possible tant que les objets unreachable ne sont pas GC/prunés : `git fsck --unreachable` / `--no-reflog` + filtrage des commits "merge-like" (stash = commit à 2 parents) puis `git stash apply <sha>` ou `git stash store -m ... <sha>`. Mais ce n'est **best effort** (délai GC par défaut ~2 semaines, `gc.pruneExpire`), donc pas une garantie. (git-scm.com Git Internals Maintenance & Data Recovery ; StackOverflow 89332 ; Baeldung "Recover a Dropped Stash" ; initialcommit "git stash drop" ; LinuxCapable)
- Bonnes pratiques avant drop : `git stash list`, `git stash show --name-only` + `git stash show -p` (audit contenu), noter le SHA du stash (`git stash list --format="%gd %H %s"`), puis drop. Citer les refs entre guillemets sous PowerShell (`stash@{N}` sensible aux braces). (LinuxCapable ; git-scm docs)

**Décision appliquée (RSI7a)** : audit contenu de chaque stash (name-only + patch -30 lignes), SHA noté avant toute action. Drop **uniquement** des stashes explicitement "legacy phase-2 redondants" (auto-stash avant merge main sur branche phase-2, contenu = fichiers coord transient). Stashes contenant code ou changements non-phase-2 : **conservés** + proposition au rapport. Drop effectué du plus haut index au plus bas pour éviter le décalage d'indices.

## Axe 3 — Workflow CI : désactiver vs réparer (dry-run migrations)

**Question** : un workflow CI cassé/obsolète doit-il être désactivé ou réparé ?

**Synthèse (sources)** :
- Un workflow de validation nightly (dry-run migrations) a une valeur défensive réelle (détecte dérive schéma, casse migration, non-idempotence) ; le désactiver supprime un filet de sécurité. La réparation est préférable quand le correctif est petit, déterministe et aligné sur le runner déjà validé. (principe SRE/CI : garder les gates cheap-and-actionable ; cohérent avec la pratique GitHub Actions "workflow_dispatch + schedule" pour smoke checks)
- Cas MidasERP : le runner `scripts/appliquer-migrations-autocommit.ts` / `npm run db:migrate:autocommit` existe précisément pour contourner la limite `drizzle-kit migrate` (transaction) sur `ALTER TYPE ... ADD VALUE`. Aligner le workflow sur ce runner canonique élimine la classe d'échec "fresh DB + enum ALTER TYPE". (preuve locale : package.json `db:migrate:autocommit` = `tsx scripts/appliquer-migrations-autocommit.ts` ; commit ec45a23 avait déjà migré le workflow vers le runner autocommit — voir findings)

**Décision appliquée (RSI7a)** : réparation minimale (alignement sur `npm run db:migrate:autocommit`, nom canonique) plutôt que désactivation. Validation YAML parse (`js-yaml` exit 0). Pas de déclenchement dispatch (pas d'auth/outillage garanti) ; vérification = syntaxe YAML + cohérence commande.

## Sources (URLs citées)

1. Git SCM — `git-branch` documentation (options `--merged/--no-merged/-d/-D/--remotes`, sémantique "reachable from commit") : https://git-scm.com/docs/git-branch
2. Git SCM — Pro Git Book "Branch Management" (`--merged` / `--no-merged`, safe delete) : https://git-scm.com/book/en/v2/Git-Branching-Branch-Management
3. Phil Haack, "Cleaning up gone branches" (squash-merge casse `--merged`, pattern "gone"/prune) : https://haacked.com/archive/2025/04/17/git-gone/
4. Baeldung, "Delete All Git Branches Which Have Been Merged" (remote merged + filtre + `git push --delete`) : https://www.baeldung.com/ops/git-remove-merged-branches
5. Git Tower FAQ, "How to Delete Fully Merged Branches" : https://www.git-tower.com/learn/git/faq/delete-merged-branches
6. Pull Panda, "Delete Git Branches: Clean-Up Strategies" (2025-11-18) : https://pullpanda.io/blog/deleting-feature-branches-cleanup-strategies
7. StackOverflow, "How do I delete all Git branches which have been merged?" : https://stackoverflow.com/questions/6127328/how-do-i-delete-all-git-branches-which-have-been-merged
8. daymade/git-safety-net SKILL.md (pièges squash/count/diff ; trial-merge comme preuve) : https://github.com/daymade/claude-code-skills/blob/main/git-safety-net/SKILL.md
9. Git SCM — `git-stash` documentation (stash = commits, drop/clear/recover, fsck incantation) : https://git-scm.com/docs/git-stash
10. LinuxCapable, "Git Stash Command..." (audit avant drop, quote stash@{N}, recovery) : https://linuxcapable.com/git-stash-command/
11. StackOverflow, "How do I recover a dropped stash in Git?" (fsck --no-reflog, dangling commit) : https://stackoverflow.com/questions/89332/how-do-i-recover-a-dropped-stash-in-git
12. initialcommit, "What git stash drop deletes..." (unreachable, GC/prune, stash apply/hash) : https://initialcommit.com/learn/git/commands/git-stash-drop
13. Baeldung, "How to Recover a Dropped Stash in Git" : https://www.baeldung.com/ops/git-recover-dropped-stash
14. GitDesktop blog, "Recovering a dropped stash: what git fsck can still find" : https://gitdesktop.app/blog/recover-a-dropped-git-stash/
15. Git SCM — Pro Git "Maintenance and Data Recovery" (reflog/fsck/dangling commit) : https://git-scm.com/book/en/v2/Git-Internals-Maintenance-and-Data-Recovery

## Limites / honnêteté
- Aucune source ne garantit la récupération post-GC : le SHA noté est une précaution best-effort.
- La vérification "merged" utilisée ici est l'ancestry (`--merged`) pour les suppressions exécutées ; pas de trial-merge massif sur les 39 branches non mergées (lecture seule / coût) — elles sont classées "non merged" = proposition.
- Vérification CI du workflow : YAML parse OK localement ; pas de run GitHub Actions dispatché (contrainte auth/outil) — la vraie preuve sera le prochain run nightly/dispatch.
