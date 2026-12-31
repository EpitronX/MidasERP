# Lock P1-1 — src/app/api/diffusion/[id]/route.ts (IDOR PATCH)

- id : p11-diffusion-idor
- tâche/slug : P1-1 GO COORD1 vague 4 — audit diffusion (r9en:465, c411 DF2, hdz4:138)
- fichier cible : `src/app/api/diffusion/[id]/route.ts`
- test autorisé : `src/app/api/diffusion/[id]/route.test.ts` (neuf ou extension)
- exclus : `src/lib/diffusion.ts` (fix T-042 livré `409cf62`), `src/lib/autorisation.ts`, `src/lib/validation.ts` (remonter si indispensable)
- horodatage : 2026-12-30T20:30:00+01:00
- statut : libéré
- Libéré : 2026-12-30T23:31:00+01:00 — livraison P1-1 : commit `a989eb4` `fix(diffusion): P1-1 scoped PATCH — accesAutorise + 404 IDOR (GO COORD1)` (2 fichiers : `route.ts` +33/-1, `route.test.ts` neuf 8 tests). QA : lint OK → 675 tests / 80 fichiers OK → `tsc --noEmit` OK → `build` OK (3 warnings préexistants hors périmètre). Pattern repris : miroir `src/app/api/evenements/[id]/route.ts:23-25` (`accesAutorise(obtenirSession(request), responsableId)` → 404 `Introuvable`) via `src/lib/rls.ts:44`. Aucun autre fichier touché (`src/lib/diffusion.ts`, `autorisation.ts`, `validation.ts` intacts).
- owner : COORD1-vague4
- mode : CORRECTION CODE P1 (PATCH scoping responsable + 404 IDOR en miroir de `src/app/api/evenements/[id]/route.ts:23-25`)
- note anti-collision : locks précédents `lock-t042-diffusion.md`, `lock-audit-c411-diffusion.md`, `lock-audit-hdz4-diffusion.md` tous `statut : libéré` ; `git status` propre sur la cible au moment du lock.
