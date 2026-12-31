# Lock — P1 garde de rôle pages GED

- **statut** : `libéré` — commit `33bdad0c3bcd892e6354c2c6ee981306bc7b0b1c`
  `fix(documents): P1 garde de role pages GED + gate gedActive + idSchema (GO COORD1)`
  (3 fichiers pages GED ; QA lint → 688 tests → tsc → build OK).
- **owner** : `COORD1-vague5` (libéré le 2026-12-31)
- **tâche** : correction GO COORD1 P1 (audit 2026-12-31 : « aucune garde de rôle côté Server Component »)
- **fichiers cibles** (périmètre fermé, 3 fichiers) :
  - `src/app/documents/page.tsx`
  - `src/app/documents/[id]/page.tsx`
  - `src/app/documents/nouveau/page.tsx`
- **correctifs** :
  - P1 : garde de rôle Server Component (patron `src/app/pilotage/page.tsx:64-77`,
    `cookies()` + `verifierJetonSession` + `estAutorise(role, "documents", …)` → `redirect("/")`)
    avant `gedActive()` et toute requête DB ;
  - P2 : `await gedActive()` fail-closed sur `[id]` et `nouveau` (écran aligné sur la liste) ;
  - P3 : `idSchema.safeParse(id)` → `notFound()` avant le select sur `[id]` ;
  - P3 optionnel : lien « Ajouter un document » conditionné au droit `ecriture`.
- **hors périmètre (interdit ici)** : `src/components/bouton-suppression.tsx`,
  `src/app/documents/[id]/signature-form.tsx`, `src/app/documents/document-form.tsx`,
  toute route `/api/documents/*`.
- **date** : 2026-12-31
- statut: libéré
- format non parsable (gras - **statut** :), ajout de la forme standard - statut: libéré — COORD1 2026-12-31T02:50:36Z
