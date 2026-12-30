# Lock correction P1-B — echange-form envoi de version

- slug: lock-champversion-echange-form
- owner: COORD1-vague4
- statut: locké
- ouvert le: 2026-12-30 (heure locale)
- motif: balayage transverse GO COORD1 `champVersion` — `src/app/echanges/echange-form.tsx` n'envoie jamais `version` dans le PATCH alors que `echangeSchema.extend(champVersion)` l'exige → toute édition d'échange échoue en 400.
- cible (écriture): `src/app/echanges/echange-form.tsx`
- périmètre: fichier cible seul + lecture seule du reste du dépôt (route API `src/app/api/echanges/[id]/route.ts`, `src/lib/validation.ts`).
- contrôle préalable (étape 0): grep `docs/lock-*.md` → aucun lock actif ne couvre `echange-form.tsx` (locks `echanges` existants ciblent `page.tsx`, `[id]/page.tsx`, `api/echanges/[id]/route.ts`) ; `git status --porcelain -- src/app/echanges/echange-form.tsx` → vide (pas de WIP chaud) ; branche `phase-2-conception-design`.
- interdits: toucher à la route API, à `src/lib/validation.ts`, ou au POST `/api/echanges`.
- statut: libéré — livraison : commit `aed3292` — QA lint ✅ / test ✅ (667) / tsc ✅ / build ✅
- libération: à la livraison (commit + QA) — voir rapport final COORD1-vague4
