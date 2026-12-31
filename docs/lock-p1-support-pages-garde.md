# Lock — P1 garde de rôle pages SAV + IDOR (COORD1 GO)

- id : `lock-p1-support-pages-garde`
- owner : `COORD1-vague5`
- statut : `locké`
- horodatage : 2026-12-31 (création)
- Périmètre (4 fichiers max, module SAV) :
  - `src/app/support/page.tsx`
  - `src/app/support/[id]/page.tsx`
  - `src/app/support/nouveau/page.tsx`
  - `src/lib/sav-registre.ts`
- Exclus (interdits) : `nouveau-ticket-form.tsx`, `reponse-ticket-form.tsx`, routes API, `src/lib/sav-quota.ts`
- Tâche : correction audit — P1-1 garde de rôle (session + droit `tickets`/`lecture`, admin|gestionnaire) avant toute requête ; P2-1 IDOR trans-locataire (`encodeURIComponent(id)` + validation UUID `params.id` → `notFound()`) ; optionnels P2-2/P2-3/P3-1 si sans risque.
- Branche : `phase-2-conception-design`
