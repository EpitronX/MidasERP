# Lock — T-084V1 bouton suppression + signature conditionnés aux droits documents

- **statut** : `libéré` — commit `d33d91e65875c8edb0ff6344c173e7415f1b1220`
  `fix(ui): T-084V1 bouton suppression + signature conditionnes aux droits documents (GO COORD1)`
  (2 fichiers + lock ; QA lint → 736 tests → tsc → build OK).
- **owner** : `COORD1-vague7` (libéré le 2026-12-31)
- **tâche** : GO COORD1 T-084V1 — conditionner `BoutonSuppression` et `SignatureForm`
  aux droits `documents` de la MATRICE (`suppression` / `ecriture`).
- **fichiers cibles** (périmètre fermé) :
  - `src/app/documents/[id]/page.tsx`
  - `src/app/documents/[id]/signature-form.tsx`
- **hors périmètre** : `src/app/documents/document-form.tsx` (ne référence pas
  `BoutonSuppression`, vérifié par grep), routes `/api/documents/*`,
  `src/components/bouton-suppression.tsx` (prérequis V0 `afficher` déjà livré, `eca8d67`).
- **date** : 2026-12-31
- statut: libéré
- format non parsable (gras - **statut** :), ajout de la forme standard - statut: libéré — COORD1 2026-12-31T02:51:15Z
