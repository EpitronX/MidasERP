# Lock champVersion — formulaire paiement

- slug: lock-champversion-paiement-form
- owner: COORD1-vague4
- statut: locké
- ouvert le: 2026-12-30 (heure locale)
- motif: balayage transverse GO COORD1 — `src/app/paiements/paiement-form.tsx` n'envoie jamais `version` dans le PATCH alors que `paiementSchema.extend(champVersion)` l'exige (sans `.optional()`) → toute édition paiement échoue en 400.
- cible (écriture): `src/app/paiements/paiement-form.tsx` seul
- périmètre: fichier cible seul + lecture seule du reste (route API `src/app/api/paiements/[id]/route.ts`, `src/lib/validation.ts`).
- contrôle préalable (étape 0): grep `docs/lock-*.md` → aucun lock actif ne couvre `paiements/paiement-form.tsx` (lock `t048d-paiement-preuve` cible l'API route store, fichier distinct) ; `git status --porcelain -- src/app/paiements/paiement-form.tsx` → vide (pas de WIP chaud).
- interdits: toucher à la route API, à `src/lib/validation.ts`, ou à tout autre formulaire.
- statut: libéré — livraison : commit `ee84538` (`fix(paiements): champVersion envoye au PATCH`) + QA lint/test/tsc OK ; build échoue sur WIP d'autrui `src/app/api/diffusion/[id]/route.ts` (doublon `evenement`, preuve `git show HEAD:` = propre) — hors périmètre.
- libération: 2026-12-30 (heure locale), à la livraison (commit + QA)
