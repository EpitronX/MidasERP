# Lock — T-084V2 bouton suppression conditionne aux droits (budget + financements)

- slug: lock-t084v2-budget-fin
- owner: COORD1-vague7
- statut: locké
- ouvert le: 2026-12-31 (heure locale)
- motif: GO T-084V2 — conditionner le bouton de suppression aux droits (MATRICE admin seul sur `budget` / `financements`) via la prop `afficher` de `bouton-suppression.tsx` (prérequis V0 `eca8d67`).
- cible (écriture): `src/app/budget/[id]/page.tsx`, `src/app/budget/budget-form.tsx`, `src/app/financements/[id]/page.tsx`, `src/app/financements/financement-form.tsx` uniquement.
- périmètre: 4 fichiers cibles seuls ; lecture seule du reste du dépend.
- interdits: toucher `src/components/bouton-suppression.tsx`, les routes API, la MATRICE, les props `champVersion` existantes, la garde + `idSchema` de `budget/[id]/page.tsx`, les pages `*/nouveau`.
- contrôle préparable (étape 0): locks `lock-champversion-budget-form` et `lock-champversion-financement-form` libérés (`827be28`, `f71afd3`) ; `git status --porcelain` sur les 4 fichiers → vide ; aucun lock actif mentionnant budget/financements.
- statut: libéré — commit `c1c22da` (`fix(ui): T-084V2 bouton suppression conditionne aux droits budget+financements (GO COORD1)`)
- QA (2026-12-31, sérialisé) :
  - `npm run lint` : **vert** (exit 0)
  - `npm test` : 85/86 fichiers verts (719 tests verts) ; seul `src/lib/universign.test.ts` échoue (17 tests) → **WIP d'un autre agent**, preuve : au HEAD `git show HEAD:src/lib/universign.ts` contient `LONGUEUR_MAX_CLE_WEBHOOK` / `ENTETE_IDEMPOTENCE`, le worktree a 28 lignes supprimées (`git diff --stat -- src/lib/universign.ts` → `28 deletions`) qui cassent `universign.ts`
  - `npm run typecheck` : erreurs **uniquement** `src/lib/universign.ts` (même WIP) ; 0 erreur sur les 4 fichiers du module
  - `npm run build` : même cause (typecheck universign) ; warning préexistant `chatter/pieces-jointes` non lié
- libéré: 2026-12-31 — rapport COORD1 T-084V2 budget+financements
- incident: les 2 formulaires (`budget-form.tsx`, `financement-form.tsx`) ont été embarqués à tort dans le commit concurrent `b8d308a` (tâche artistes, course git) — contenu identique à la livraison prévue, aucun diff résiduel, page `[id]` + lock livrés par `c1c22da`
