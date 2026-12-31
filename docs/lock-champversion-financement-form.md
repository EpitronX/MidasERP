# Lock balayage champVersion — formulaire financement

- slug: lock-champversion-financement-form
- owner: COORD1-vague4
- statut: locké
- ouvert le: 2026-12-30 (heure locale)
- motif: balayage transverse GO COORD1 — `src/app/financements/financement-form.tsx` : vérifier que le PATCH envoie `version` (`champVersion` exigé par la route).
- cible (écriture): `src/app/financements/financement-form.tsx` uniquement
- périmètre: fichier cible seul + lecture seule du reste du dépôt (route API `src/app/api/financements/*`, `src/lib/validation.ts`).
- contrôle préalable (étape 1): grep `docs/lock-*.md` → aucun lock actif ne couvre `financement-form.tsx` (locks mentionnant « financement » : `lock-p1b-materiel-form-version` libéré, `lock-audit-hdz4-echeances-financements-id` libéré, `lock-audit-c411-mouvements-route` libéré) ; `git status --porcelain -- src/app/financements/` → vide (pas de WIP chaud).
- interdits: toucher la route API, `src/lib/validation.ts`, le POST du formulaire.
- statut: en cours
- statut: libéré — livraison : commit `f71afd3` (`fix(financements): champVersion envoye au PATCH`) + QA lint/test/tsc/build OK
- libération: à la livraison (commit + QA) — voir rapport final COORD1-vague4
