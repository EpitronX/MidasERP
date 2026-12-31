# Lock — B2bis idSchema support/tickets/[id] (COORD1 GO)

- id : `lock-b2bis-support-idschema`
- owner : `COORD1-vague5`
- statut : `libéré`
- horodatage : 2026-12-31 (création)
- Libéré : 2026-12-31 — GO B2bis livré commit `636c011`
  `fix(support): B2bis idSchema avant appel registre — id non-uuid refuse (GO COORD1)`
  (2 fichiers : route + test existant étendu d'1 cas).
  QA : lint ✓, 708 tests ✓ (+1), `tsc --noEmit` ✓, `build` ✓.
- Périmètre (2 fichiers, module SAV) :
  - `src/app/api/support/tickets/[id]/route.ts`
  - `src/app/api/support/tickets/[id]/route.test.ts`
- Exclus (interdits) : `src/lib/sav-registre.ts`, `src/lib/validation.ts`
  (lecture seule), routes `sav/**`, pages/composants `src/app/support/**`,
  autres locks.
- Tâche : GO B2bis — validation `idSchema` en tête de `GET`, **avant** tout
  appel registre : id non-uuid → `400 { error: "Identifiant invalide" }`
  (code exact des routes `[id]` métier, ex. `src/app/api/materiel/[id]/route.ts`),
  - 1 test (id non-uuid → 400, `consulterMonTicket` jamais appelé).
- Branche : `phase-2-conception-design`
