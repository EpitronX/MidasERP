# Lock — T-083I garde de rôle RSC evenements/billets/lieux/materiel

- tâche : T-083I (vague 6B, familles métier) — GO COORD1
- owner : COORD1-vague6
- statut : libéré
- libéré le : 2026-12-31 — livré commit `cee3a8c` (9 pages, QA lint/test/tsc/build verts)
- périmètre (écriture) :
  - `src/app/evenements/page.tsx`
  - `src/app/evenements/[id]/page.tsx`
  - `src/app/billets/page.tsx`
  - `src/app/billets/[id]/page.tsx`
  - `src/app/billets/nouveau/page.tsx`
  - `src/app/lieux/page.tsx`
  - `src/app/lieux/[id]/page.tsx`
  - `src/app/materiel/page.tsx`
  - `src/app/materiel/[id]/page.tsx`
- hors périmètre (vérifié) : `lieux/nouveau` et `evenements/nouveau` = `use client`,
  `materiel/nouveau` = rendu sans données → sautés.
- motif : garde `cookies()` → `verifierJetonSession` → `estAutorise(role, table, droit)`
  en tête de handler AVANT toute requête (patron `src/app/documents/page.tsx:29-35`) ;
  `idSchema.safeParse` → `notFound()` avant le select sur chaque `[id]`.
- étape 0 : locks `lock-*{evenement,billet,lieu,materiel}*` tous `libéré` au scan ;
  `git status --porcelain --` sur les 9 cibles → vide (pas de WIP chaud).
