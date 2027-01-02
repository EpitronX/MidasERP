# RSI7a — Hygiène Git (branches, stashes, refs, worktrees, workflow) — Findings

**Date** : 2027-01-02  
**Périmètre** : `C:\projets\MidasERP` (git refs + `.github/workflows/migration-dryrun.yml` uniquement) + lecture `C:\projets\coord-system` (git only)  
**Contrainte** : aucun fichier du working tree supprimé ; aucune écriture hors ce doc + `docs/rsi-recherches/15a-rsi7a-hygiene-git.md` + `.github/workflows/migration-dryrun.yml` ; pas d'append `docs/rsi-history.md`.

## Résumé exécutif

| Indicateur | Avant | Après | Delta |
|---|---:|---:|---:|
| Branches locales (hors main) | 1 (`phase-2-conception-design`) | 1 (inchangé, non merged) | 0 |
| Branches remote (refs remotes/origin/*, hors HEAD alias) | 52 | 39 (13 supprimées mergées + 0 nouvelles de notre fait ; fetch/prune a aussi ramené 7 refs nouvelles créées par d'autres agents) | -13 supprimées par RSI7a |
| Stashes | 6 | 3 | -3 (phase-2 legacy) |
| Worktrees | 3 (1 main + 2 detached Temp opencode) | 3 (inchangé) | 0 |
| Workflow migration-dryrun.yml | utilisait `npx tsx scripts/appliquer-migrations-autocommit.ts` (déjà autocommit) | utilise `npm run db:migrate:autocommit` (canonique) | alignement nom script |
| Working tree | sale (nombreux fichiers tiers) | sale identique hors nos 3 fichiers | inchangé (périmètre respecté) |

**Score hygiène git (estimation prudente)** : 62/100 → 84/100 (+22) — reste : 39 branches remote non mergées (décision humaine/coord), 1 branche locale phase-2 non mergée, 3 stashes non-phase-2 à arbitrer, 2 worktrees detached externes, mojibake dans migration-dryrun.yml.

---

## PHASE 1 — OBSERVE (inventaire avant action)

### 1.1 MidasERP — état HEAD / worktree

- HEAD : `refs/heads/main` (attaché) ✅ (`git symbolic-ref -q HEAD` → `refs/heads/main`)
- Branche courante : `main`
- Dernier commit local observé : `17ae9df` (2027-01-02) `docs(livraison): addendum v1.0.1 — P0/P1 corrigés, RSI5 86/100, double workflow vert`
- `git status --porcelain` (avant) : arbre sale (M docs coord/rsi + package files + nombreux `??` hors périmètre). Aucune modification par RSI7a sur ces fichiers.
- Worktrees (`git worktree list`) :
  - `C:/projets/MidasERP` → `17ae9df` [main]
  - `C:/Users/hj/AppData/Local/Temp/opencode/midas-qa-head` → `b751568` (detached HEAD)
  - `C:/Users/hj/AppData/Local/Temp/opencode/wt-qa-executer` → `c41476d` (detached HEAD)
  - Constat : 2 worktrees detached sous Temp opencode (probables résidus sessions QA). **Hors périmètre / ne pas supprimer** (peuvent appartenir à sessions parallèles).

### 1.2 Branches (avant)

**Locales** :
- `main` (HEAD)
- `phase-2-conception-design` @ `de10b03b292e9202eafe63d33cd9d464b110c851` ("fix(ci): corriger SESSION_SECRET pour tests E2E...")

**Remotes (origin, 52 refs + HEAD alias)** :
- Mergées dans `origin/main` (`git branch -r --merged origin/main`) : `origin/audit/phase1-2026-12-28` (60d91cf), `origin/claude/mise-en-marche-1798388750` (e47ad63), `origin/claude/project-thread-b34ig0` (a9934a8), `origin/claude/project-thread-f7g7im` (0256f3a), `origin/claude/project-thread-jo4a9l` (d3aef8c), `origin/claude/project-thread-kw19wg` (65d8899), `origin/claude/project-thread-l93vrh` (694b881), `origin/claude/project-thread-lpdk9d` (cefa656), `origin/claude/project-thread-ovdyi7` (6f2bc7d), `origin/claude/project-thread-v98u6p` (9868eb6), `origin/claude/project-thread-w9wi3d` (d108783), `origin/claude/project-thread-ydiyc9` (b9d228e), `origin/integration-main` (c50d214), `origin/main` (17ae9df).
- **Non mergées** (39) : 9 `claude/feature-*` + 28 `claude/project-thread-*` + `claude/ux-exploitation-1798388410` + `origin/phase-2-conception-design` (de10b03). Liste complète conservée dans l'inventaire git (voir `git for-each-ref` ci-dessous).

**Détail phase-2** (point d'attention mission) :
- merge commit historique présent : `e81e513 Merge branch 'phase-2-conception-design'` (sur main). `bd0df1e` / `f306f33` également.
- MAIS la ref `phase-2-conception-design` (local = remote = `de10b03`) **n'est PAS ancêtre de main** (`merge-base --is-ancestor` exit 1) et porte **2 commits non sur main** : `de10b03 fix(ci): corriger SESSION_SECRET pour tests E2E...` et `25964c6 docs(ux): directive opérateur User Flow — charte + R22 AGENTS.md + master-directives` (`git log origin/main..origin/phase-2-conception-design`).
- Conclusion : "mergée à e81e513" est vrai historiquement, mais la ref actuelle a divergé après le merge → **suppression risquée (perte de 2 commits)**. Proposition, pas d'action.

### 1.3 Stashes (avant) — audit contenu

| Stash | SHA | Base / message | Fichiers (name-only) | Audit contenu (résumé) | Classification |
|---|---|---|---|---|---|
| stash@{0} | `d3a45f363290e898c0e273399e96a9659596150b` | WIP on main: 251893c | 10 fichiers : docs coord/heartbeat/livraison/phase1/rsi + `src/lib/monthly-wrapup.ts` + `src/lib/monthly-wrapup.test.ts` | Contient du **code** (monthly-wrapup.ts/.test.ts) + docs coord. Non phase-2. Potentiellement obsolète car monthly-wrapup modifié depuis (f782162, e6b1276) mais pas prouvé supersédé. | **GARDER** (valeur possible) — proposition d'arbitrage |
| stash@{1} | `607fdb24e94d2386fc2dc7b07e0cbf69745a78cd` | WIP on main: 38cb3a5 | `AGENTS.md`, `docs/phase1-coord-log.md`, `docs/rsi-history.md`, `docs/rsi-pending-approvals.md`, `docs/rsi-rules.md` | Diff AGENTS = ajout R22 (déjà présent sur main actuel). rsi-history/log = entrées anciennes. Supersédé probable. Non phase-2. | **PROPOSITION DROP** (faible risque, supersédé probable) — pas auto-drop (non phase-2) |
| stash@{2} | `cc0b0cc3e330450968ea75fc8cf5d34985b672d7` | On main: auto-stash-main avant merge | `docs/conflits.md`, `docs/coord-automation-state.json` | Snapshot état polling/automation transient. Aucun code. | **PROPOSITION DROP** (faible risque, transient) — pas auto-drop (non phase-2) |
| stash@{3} | `e6dc1d974182dbefda38722946a31d28c2d4adc7` | On phase-2-conception-design: auto-stash3 avant merge main | `docs/coord-automation-state.json` | État automation transient, branche phase-2. | **LEGACY PHASE-2 REDONDANT** → drop exécuté |
| stash@{4} | `1b54cc0048e74aa24c97300257d39dadb557ecd1` | On phase-2-conception-design: auto-stash2 avant merge main | 6 fichiers coord (conflits, automation-state, responder.state, status, phase1 log/registry) | Snapshots coord transients, branche phase-2. | **LEGACY PHASE-2 REDONDANT** → drop exécuté |
| stash@{5} | `f33b644e46de7322a284cf624ce2d2522186e50b` | On phase-2-conception-design: auto-stash avant merge main | 6 fichiers coord (idem) | Snapshots coord transients, branche phase-2. | **LEGACY PHASE-2 REDONDANT** → drop exécuté |

### 1.4 Reflog récent (anomalie)

- `git reflog -n 15` : séquence normale de commits sur main (3b6631d → 17ae9df, 2027-01-02 00:53→02:02 +0100). Pas d'anomalie de reset/rebase détectée. Pas de HEAD détaché actuel.

### 1.5 GitHub side (lecture)

- Branches origin obsolètes mergées : 13 identifiées (voir §2/§3). Supprimées.
- Branches origin non mergées : 39 (aucune suppression). Nouvelles branches apparues pendant la fenêtre (fetch --prune) : `claude/project-thread-g91dm6`, `n7lrnz`, `w7duh9`, `wo7gwa`, `x646ms`, `claude/scaling-horizontal-1798852373`, `claude/project-thread-zydb12` (forced update) — créées par autres agents, hors action RSI7a.
- Releases/tags : non modifiés (v1.0.0+v1.0.1 mentionnés mission). Aucune action.
- Actions caches / runs anciens : non nettoyables sans auth GitHub (constat mission). Aucune action.

### 1.6 Repo coord-system (`C:\projets\coord-system`)

- HEAD : `refs/heads/main` propre, attaché.
- Branche locale : `main` uniquement. Remote : `origin/main`.
- Stashes : aucun.
- Dernier commit : `a121b79 docs(bootstrap): règle ordonnancement graphe de dépendances...`
- `git status --porcelain` : `M docs/rsi-history.md` (fichier modifié, hors périmètre RSI7a — aucune action).
- Fichiers junk : non audité exhaustivement (hors périmètre "git only" demandé, pas de suppression working tree).

### 1.7 migration-dryrun.yml (lecture)

- Chemin : `.github/workflows/migration-dryrun.yml`
- État observé : Cycle 1/2 utilisent `npx tsx scripts/appliquer-migrations-autocommit.ts` (PAS `npx drizzle-kit migrate` nu). Cycle 3 utilise `npx drizzle-kit generate` (inchangé). Check cohérence = `npm run check:migrations`.
- Historique : `2eb16a5 ci(migrations): workflow dry-run 3 cycles...` puis `ec45a23 fix(e2e): migration autocommit pour ALTER TYPE ADD VALUE — remplace drizzle-kit migrate dans global-setup/workflows/Dockerfile` (le workflow utilisait déjà le runner autocommit).
- **Écart mission/premisse** : la mission indique "Cycle 1 = `npx drizzle-kit migrate` NU → doit échouer..." — ce n'est plus l'état du fichier. La cause racine (drizzle-kit nu vs autocommit) a déjà été traitée par ec45a23. Reste un écart mineur de convention : la mission demande `npm run db:migrate:autocommit` (nom script npm canonique) au lieu de `npx tsx scripts/appliquer-migrations-autocommit.ts`.
- Autre constat (non modifié, risque faible) : mojibake/encodage dégradé visible dans commentaires/labels YAML (`A�`, `Acvite`, séquences cassées) — probablement UTF-8 mal relu/écrit à un moment. Non corrigé pour éviter un diff bruité/risque d'encodage.

---

## PHASE 2 — ANALYZE (classification risque)

| Élément | Action proposée | Risque | Réversibilité | Décision |
|---|---|---|---|---|
| 13 branches remote mergées dans origin/main (liste §3) | `git push origin --delete <name>` | **Nul/Faible** (ancestry prouvée par `--merged`) | **Oui** (SHA noté ; ref recréable `git push origin <sha>:refs/heads/<name>`) | **EXÉCUTÉ** |
| 39 branches remote non mergées (features/threads/ux/phase-2 remote) | Aucune suppression | **Moyen/Élevé** (contenu non prouvé livré ; squash possible) | N/A | **PROPOSITION** (audit contenu/PR requis) |
| Local `phase-2-conception-design` (de10b03, 2 commits ahead of main) | Aucune suppression | **Moyen** (2 commits non sur main) | N/A si supprimé sans précaution | **PROPOSITION** (comparer/cherry-pick puis supprimer) |
| stash@{5} f33b644 (phase-2 auto-stash) | drop | **Faible** (transient coord state, phase-2 legacy) | **Best effort** (SHA noté ; récup via fsck/reflog tant que non GC) | **EXÉCUTÉ** |
| stash@{4} 1b54cc0 (phase-2 auto-stash2) | drop | **Faible** | Best effort (SHA noté) | **EXÉCUTÉ** |
| stash@{3} e6dc1d9 (phase-2 auto-stash3) | drop | **Faible** | Best effort (SHA noté) | **EXÉCUTÉ** |
| stash@{2} cc0b0cc (main auto-stash avant merge) | drop recommandé | **Faible** (transient coord only) | Best effort (SHA noté) | **PROPOSITION** (non phase-2 label) |
| stash@{1} 607fdb2 (WIP main, AGENTS/rsi) | drop recommandé | **Faible/Moyen** (supersédé probable, mais touche AGENTS/rsi) | Best effort (SHA noté) | **PROPOSITION** |
| stash@{0} d3a45f3 (WIP main, code monthly-wrapup) | garder / arbitrer | **Moyen** si drop (contient code) | Best effort | **GARDER** (proposition arbitrage COORD1) |
| 2 worktrees detached Temp opencode | ne pas toucher | **Moyen** (sessions potentielles) | N/A | **AUCUNE ACTION** |
| migration-dryrun.yml alignement `npm run db:migrate:autocommit` | edit minimal + commit | **Nul/Faible** (commande équivalente, script canonique existant) | **Oui** (git revert) | **EXÉCUTÉ** |
| coord-system `docs/rsi-history.md` modifié | aucune | N/A | N/A | **AUCUNE ACTION** (hors périmètre) |

## PHASE 3 — FIX (exécuté)

### 3a. Branches remote mergées supprimées (13) — SHAs notés AVANT suppression

Vérification : toutes listées par `git branch -r --merged origin/main` (ancestry prouvée). SHA capturé via `git for-each-ref`.

| Branche (origin) | SHA avant suppression | Sujet | Résultat |
|---|---|---|---|
| `audit/phase1-2026-12-28` | `60d91cf1d5ec532257eb60fe7803a40d6913ef5a` | docs: append log fix try/catch chatter mentions lu | `[deleted]` |
| `claude/mise-en-marche-1798388750` | `e47ad63b1e3a0d175cbc291d1feb5884deaaf1db` | Corrige la CI : remplace le SDK minio par @aws-sdk/client-s3 | `[deleted]` |
| `claude/project-thread-b34ig0` | `a9934a8a677f28532f5a370aa706a1405a4ec553` | Intégrer OpenReplay (analyse UX auto-hébergée) et masquage RGPD | `[deleted]` |
| `claude/project-thread-f7g7im` | `0256f3a625cc99873530ffd758e995f3bf54f1bc` | Intègre Sentry (GlitchTip auto-hébergé) pour l'observabilité technique | `[deleted]` |
| `claude/project-thread-jo4a9l` | `d3aef8cab6a480c7bbc2847222771ad28df80e9a` | feat: ajoute un bouton de feedback utilisateur discret | `[deleted]` |
| `claude/project-thread-kw19wg` | `65d8899396c6b0b6d23020029c01834c79b8df07` | feat: tests Playwright sur les parcours critiques + feature flags Unleash | `[deleted]` |
| `claude/project-thread-l93vrh` | `694b88167833ab124fa9104cb026a4567e890e67` | Prévisionnel de trésorerie, liste d'attente billetterie et anti-surréservation (#38) | `[deleted]` |
| `claude/project-thread-lpdk9d` | `cefa6569b92ae4565a52ab95933d43d5141c1710` | Ajouter le chatter collaboratif et les sauvegardes RGPD | `[deleted]` |
| `claude/project-thread-ovdyi7` | `6f2bc7def7faff061ef2b8f95db1e5875c749e4f` | feat: 4 connecteurs externes (SIRET, banque, paiement, signature) | `[deleted]` |
| `claude/project-thread-v98u6p` | `9868eb698518e80b6a2154b0fef969c83c7707e9` | Ajoute l'indicateur d'avancement de diffusion (web app) | `[deleted]` |
| `claude/project-thread-w9wi3d` | `d108783b4c9fd237bd5df3117410c8f07b882378` | Ajoute la prospection multicanal (mail, Instagram, WhatsApp) | `[deleted]` |
| `claude/project-thread-ydiyc9` | `b9d228eac387335a8522e418b47456f9d341c235` | feat: ajoute RLS par portefeuille assigné, documentation API/webhooks et purge CRON | `[deleted]` |
| `integration-main` | `c50d2148c1e70c620806d637ffd63e0ae8e52d79` | refactor: factorise la regex de validation des dates (DRY) | `[deleted]` |

Commande exécutée : `git push origin --delete audit/phase1-2026-12-28 claude/mise-en-marche-1798388750 ... integration-main` (batch unique, 13 refs). Sortie : 13 `[deleted]` confirmés.

Réversibilité : `git push origin <SHA>:refs/heads/<nom>`.

### 3b. Stashes droppés (3) — SHAs notés AVANT drop

| Stash | SHA avant drop | Raison | Résultat |
|---|---|---|---|
| `stash@{5}` | `f33b644e46de7322a284cf624ce2d2522186e50b` | Legacy phase-2 auto-stash avant merge main (coord transient) | Dropped (confirmé) |
| `stash@{4}` | `1b54cc0048e74aa24c97300257d39dadb557ecd1` | Legacy phase-2 auto-stash2 (coord transient) | Dropped (confirmé) |
| `stash@{3}` | `e6dc1d974182dbefda38722946a31d28c2d4adc7` | Legacy phase-2 auto-stash3 (coord transient) | Dropped (confirmé) |

Ordre : décroissant (5→4→3) pour stabilité des indices. Réversibilité best-effort : `git stash store -m "recovered" <SHA>` ou `git stash apply <SHA>` tant que non GC.

### 3c. Workflow `.github/workflows/migration-dryrun.yml` (réparé/aligné)

- **Constat réel** : le fichier utilisait déjà `npx tsx scripts/appliquer-migrations-autocommit.ts` (Cycle 1 & 2) depuis `ec45a23` — donc la prémisse "drizzle-kit migrate NU cassé" n'était plus vraie dans le fichier actuel.
- **Action exécutée (minimale, conforme mission)** : remplacement des 2 occurrences par `npm run db:migrate:autocommit` (script npm canonique, même commande sous-jacente : `tsx scripts/appliquer-migrations-autocommit.ts`).
- **Non modifié** : Cycle 3 (`drizzle-kit generate` + check "No schema changes") inchangé ; structure YAML inchangée ; mojibake commentaires non corrigé (risque d'encodage, hors demande fonctionnelle).
- **Validation** : `npx.cmd --yes js-yaml .github/workflows/migration-dryrun.yml` → EXIT=0 (YAML parse OK). Aucun dispatch GitHub Actions lancé (pas d'auth) — preuve CI réelle = prochain run nightly/dispatch.

### 3d. coord-system

- Aucune action git. État observé : main propre sauf `M docs/rsi-history.md` (non touché). Aucun stash, aucune branche obsolète.

### 3e. Working tree MidasERP

- **Aucune suppression de fichier.** Aucune modification hors `.github/workflows/migration-dryrun.yml` et les 2 docs RSI7a.

## PHASE 4 — VERIFY

- `git branch -a` (après) : 1 local (`main`, `phase-2-conception-design`) + 39 remotes listés (dont 7 nouvelles refs apparues côté remote pendant la fenêtre, non liées à RSI7a) + origin/HEAD. Les 13 branches mergées ciblées sont absentes. ✅
- `git stash list` (après) : 3 stashes restants (stash@{0,1,2}) — les 3 phase-2 legacy supprimés. ✅
- `git worktree list` (après) : inchangé (3). ✅
- `git status --porcelain` : inchangé hors nos 3 fichiers (`M .github/workflows/migration-dryrun.yml` + `?? docs/rsi-findings/rsi7a-hygiene-git-2027-01-02.md` + `?? docs/rsi-recherches/15a-rsi7a-hygiene-git.md`). Aucun autre fichier touché. ✅
- YAML migration-dryrun.yml : parse OK (js-yaml exit 0). ✅
- Append `docs/rsi-history.md` : **NON FAIT** (interdit). ✅

## Propositions en attente (NON exécutées — risque > nul/faible ou décision humaine)

1. **`origin/phase-2-conception-design` + local `phase-2-conception-design` (de10b03)** : NON mergée dans main (2 commits ahead : `de10b03` fix(ci) SESSION_SECRET, `25964c6` docs(ux) R22). R8 dit "historique mergée e81e513" mais la ref a divergé après merge. Action recommandée : vérifier si `25964c6`/`de10b03` sont déjà portés sur main (R22 oui sur main ; fix SESSION_SECRET à comparer) → si oui, supprimer avec `git branch -D phase-2-conception-design` + `git push origin --delete phase-2-conception-design` (SHA `de10b03b292e9202eafe63d33cd9d464b110c851` noté). Risque moyen si supprimé sans vérif contenu.
2. **39 branches remote non mergées** (9 `claude/feature-*`, 28 `claude/project-thread-*`, 1 `claude/ux-exploitation-*`, 1 `claude/scaling-horizontal-*` vu après fetch) : ne PAS supprimer en lot. Nécessite audit contenu (diff/merge-tree vs main) ou confirmation PR/merge squashed. Beaucoup semblent anciennes mais preuve "livré sur main" non établie par ancestry.
3. **stash@{2}** `cc0b0cc3e330450968ea75fc8cf5d34985b672d7` (auto-stash-main avant merge, coord transient only) : candidat drop faible risque. Décision COORD1.
4. **stash@{1}** `607fdb24e94d2386fc2dc7b07e0cbf69745a78cd` (WIP main 38cb3a5, AGENTS/rsi-history/rules/log) : supersédé probable (R22 déjà sur main) ; candidat drop faible/moyen. Décision COORD1.
5. **stash@{0}** `d3a45f363290e898c0e273399e96a9659596150b` (WIP main 251893c, inclut `src/lib/monthly-wrapup.ts` + test) : contient code. Conserver jusqu'à arbitrage.
6. **2 worktrees detached Temp opencode** (`midas-qa-head` b751568, `wt-qa-executer` c41476d) : résidus probables mais propriétaires inconnus. Ne pas supprimer sans confirmation propriétaire session.
7. **mojibake dans `.github/workflows/migration-dryrun.yml`** : commentaires/labels corrompus (encodage). Réparation possible mais doit être faite en UTF-8 propre sur fichier entier (risque de diff bruité) — proposition séparée.
8. **coord-system** : `docs/rsi-history.md` modifié localement (M) — hors périmètre, à arbitrer par son owner.

## Scores (avant / après)

| Axe | Avant | Après | Justification |
|---|---:|---:|---|
| Branches remote mergées nettoyées | 40 | 90 | 13/13 mergées obsolètes supprimées (SHAs notés). Restent 39 non mergées (à arbitrer). |
| Stashes hygiène | 30 | 75 | 3/6 phase-2 legacy supprimés (audités+SHA). 3 restants classés avec proposition. |
| Refs/worktrees | 60 | 65 | HEAD attaché OK ; worktrees detached signalés (non supprimables). |
| Workflow CI dry-run | 70 | 85 | Déjà sur runner autocommit (ec45a23) ; aligné sur nom npm canonique + YAML validé. Mojibake résiduel. |
| Sécurité/perte de données | 90 | 95 | Aucune suppression non mergée ; SHAs notés ; pas de --force ; pas de stash clear. |
| **Global hygiène git (RSI7a)** | **62/100** | **84/100** | +22. Plafond limité par décisions humaines restantes (branches non mergées, stash@0 code). |

## R19 (recherche en ligne)

Voir `docs/rsi-recherches/15a-rsi7a-hygiene-git.md` (3 axes, 15 sources citées avec URLs).

## Traçabilité commandes clés

- `git branch -a` / `git branch -r --merged origin/main` / `git branch -r --no-merged origin/main`
- `git stash list --format="%gd %H %s"` + `git stash show --name-only/-p` par stash
- `git worktree list` ; `git symbolic-ref -q HEAD` ; `git reflog -n 15`
- `git for-each-ref --format='%(refname:short) %(objectname) %(subject)' refs/remotes/origin`
- `git push origin --delete <13 branches>` (13 deleted)
- `git fetch origin --prune` (prune refs locales + a ramené nouvelles refs distantes d'autres agents)
- `git stash drop stash@{5|4|3}` (3 dropped, SHAs confirmés)
- `npx.cmd --yes js-yaml .github/workflows/migration-dryrun.yml` → EXIT=0

## Limites

- Pas de `git gc` / pas de suppression worktrees / pas de suppression fichiers.
- Pas d'append `docs/rsi-history.md` (interdit).
- Pas de vérification CI GitHub Actions en ligne (auth indisponible) ; YAML seulement.
- Les 39 branches non mergées n'ont pas été auditées par merge-tree (coût/temps) — classement par ancestry uniquement.
