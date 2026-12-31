# Lock — T-088 consolidation `idSchema` (2 pages)

- **id** : `t088-idSchema-consolidation`
- **owner** : `COORD1-vague7`
- **slug** : `t088-idSchema-consolidation`
- **tâche** : T-088 (P3)
- **branche** : `phase-2-conception-design`
- **horodatage** : 2026-12-31T02:55:00+01:00
- **statut** : `libéré` — libéré le 2026-12-31T02:56:00+01:00 — T-088 FAIT (commit `6e0eb3d`, QA vert : lint 0, 716/716 tests, tsc 0, build 0)

## Périmètre (2 fichiers UNIQUEMENT)

1. `src/app/utilisateurs/[id]/page.tsx` — suppression du schéma uuid local (l.15) + commentaire lock T-063, import de `idSchema` depuis `@/lib/validation`.
2. `src/app/budget/[id]/page.tsx` — idem (`idLocalSchema` l.15). **GO explicite COORD1** malgré la mention « finance / lot 25 » du lock T-063 (lock `libéré` le 2026-12-31T07:00 — `docs/lock-t063-lirecorps-id.md:9` ; remplacement cosmétique de helper, aucun changement de comportement).

Non modifié : `src/lib/validation.ts` (lu seul — `idSchema` exporté l.15, `z.string().uuid("Identifiant invalide")`).

## Contexte

- Lock T-063 (`docs/lock-t063-lirecorps-id.md`) **libéré** → l'interdiction d'importer `idSchema` est levée.
- 22 pages importent déjà l'helper ; ces 2 pages déclaraient encore un uuid local.
- Schéma local : `z.string().uuid()` (message zod par défaut) vs projet : `z.string().uuid("Identifiant invalide")` — message projet conservé (voir rapport).

## Anti-conflit (à la prise)

- `git status --porcelain` sur les 3 fichiers (cibles + `src/lib/validation.ts`) → vide (0 ` M`).
- Locks citant les cibles : `lock-t083e-utilisateurs-garde` → `libéré` ; `lock-p1-finance-pages-garde` → `libéré` ; `lock-t083c-cotisations-budget-garde` → `libéré` ; `lock-t083d-finance2-garde` → `libéré` ; `lock-t063` → `libéré`.
- Locks `statut: locké` au re-scan (`lock-drizzle`, `lock-t025`, `lock-t056`, `lock-champversion-*`, `lock-p1b-materiel-form-version`, `lock-t089-gardes-nouveau`, `lock-t085`, `lock-champversion-echange-form`) : **aucun ne couvre les 2 cibles**.
- `lock-t089-gardes-nouveau` couvre `utilisateurs/nouveau/page.tsx` (page distincte, hors cible).

## QA avant commit

`npm run lint` → `npm test` → `npx tsc --noEmit` → `npm run build`

## Libération

À libérer (`statut : libéré` + commit `docs(lock):`) après QA vert et commit `refactor(pages): T-088 …`.

- statut: libéré
- format non parsable (gras - **statut** :), ajout de la forme standard - statut: libéré — COORD1 2026-12-31T02:51:15Z
