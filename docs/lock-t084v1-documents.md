# Lock — T-084V1 bouton suppression + signature conditionnés aux droits documents

- **statut** : `locké`
- **owner** : `COORD1-vague7`
- **tâche** : GO COORD1 T-084V1 — conditionner `BoutonSuppression` et `SignatureForm`
  aux droits `documents` de la MATRICE (`suppression` / `ecriture`).
- **fichiers cibles** (périmètre fermé) :
  - `src/app/documents/[id]/page.tsx`
  - `src/app/documents/[id]/signature-form.tsx`
- **hors périmètre** : `src/app/documents/document-form.tsx` (ne référence pas
  `BoutonSuppression`, vérifié par grep), routes `/api/documents/*`,
  `src/components/bouton-suppression.tsx` (prérequis V0 `afficher` déjà livré, `eca8d67`).
- **date** : 2026-12-31
