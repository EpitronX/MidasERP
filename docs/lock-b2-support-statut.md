# Lock — B2 propagation statut réel support/tickets/[id] (COORD1 GO)

- id : `lock-b2-support-statut`
- owner : `COORD1-vague5`
- statut : `libéré`
- horodatage : 2026-12-31 (création)
- Libéré : 2026-12-31 — GO B2 livré commit `58bca34`
  `fix(support): B2 propagation statut reel — 404 vs 503 selon registre (GO COORD1)`
  (2 fichiers : route + nouveau `route.test.ts`).
  QA : lint ✓, 707 tests ✓, `tsc --noEmit` ✓, `build` ✓.
- Périmètre (2 fichiers, module SAV) :
  - `src/app/api/support/tickets/[id]/route.ts`
  - `src/app/api/support/tickets/[id]/route.test.ts` (nouveau)
- Exclus (interdits) : `src/lib/sav-registre.ts`, `src/lib/sav-quota.ts`,
  `nouveau-ticket-form.tsx`, `reponse-ticket-form.tsx`, routes `sav/**` du
  central, `src/lib/validation.ts`.
- Tâche : GO B2 — propager la discrimination `trouve | introuvable |
indisponible` de `consulterMonTicket()` : 404 si réellement introuvable,
  503 `{ error: "service indisponible" }` si registre KO (D13),
  403/401 inchangés si la session/droit manque.
- Branche : `phase-2-conception-design`
