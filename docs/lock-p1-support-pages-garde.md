# Lock — P1 garde de rôle pages SAV + IDOR (COORD1 GO)

- id : `lock-p1-support-pages-garde`
- owner : `COORD1-vague5`
- statut : `libéré`
- horodatage : 2026-12-31 (création)
- Libéré : 2026-12-31T01:10:00+01:00 — correctifs livrés commit `ce4e231`
  `fix(support): P1 garde de role pages SAV + IDOR encodeURIComponent (GO COORD1)`
  (4 fichiers du périmètre : 3 pages SAV + `src/lib/sav-registre.ts`).
  QA : lint ✓ (sur les 4 fichiers), 703 tests ✓, `tsc --noEmit` ✓, `build` ✓.
  Anomalie de course consignée : le 1ᵉʳ `git commit` a capturé 2 docs de
  l'agent 7k2m stagés dans la fenêtre du hook lint-staged ; amend tenté puis
  abandonné car 2 commits d'autres agents sont passés au-dessus (réécriture
  interdite) — contenu docs 7k2m préservé, aucun impact sur le code SAV.
  Note : le lock a été signalé `lock-orphelin` par le polling (owner sans
  heartbeat) pendant la tâche — sans objet, lock détenu et libéré ici.
- Périmètre (4 fichiers max, module SAV) :
  - `src/app/support/page.tsx`
  - `src/app/support/[id]/page.tsx`
  - `src/app/support/nouveau/page.tsx`
  - `src/lib/sav-registre.ts`
- Exclus (interdits) : `nouveau-ticket-form.tsx`, `reponse-ticket-form.tsx`, routes API, `src/lib/sav-quota.ts`
- Tâche : correction audit — P1-1 garde de rôle (session + droit `tickets`/`lecture`, admin|gestionnaire) avant toute requête ; P2-1 IDOR trans-locataire (`encodeURIComponent(id)` + validation UUID `params.id` → `notFound()`) ; optionnels P2-2/P2-3/P3-1 si sans risque.
- Branche : `phase-2-conception-design`
