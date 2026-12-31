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
- statut: en cours
