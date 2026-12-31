# Lock — T-083C garde de rôle RSC cotisations (listes) + budget (liste) (COORD1-vague6)

- statut : `libéré` — 2026-12-31 : correctifs livrés et commités (`3d86f41`, 4 fichiers : 3 pages + lock), QA complète verte (lint 0, 708/708 tests, tsc 0, build 0). Staging area partagée (WIP d'autrui) : ajout strict fichier par fichier + commit partiel par pathspec, aucun `git add -A`.
- owner : `COORD1-vague6`
- horodatage : 2026-12-31T01:52:46+01:00 (GO COORD1 T-083 vague 6A)
- périmètre (3 fichiers UNIQUEMENT) :
  - `src/app/cotisations/page.tsx` (table `cotisations`, droit `lecture`)
  - `src/app/cotisations/[id]/page.tsx` (table `cotisations`, droit `lecture` + `idSchema.safeParse` → `notFound()` avant select)
  - `src/app/budget/page.tsx` (table `budget`, droit `lecture`)
- correctifs : garde de rôle serveur en tête de handler AVANT toute requête : `cookies()` → `verifierJetonSession(...)` → `!session || !estAutorise(session.role as Role, "<table>", "lecture")` → `redirect("/")` — patron `src/app/documents/page.tsx:29-35` / `src/app/budget/[id]/page.tsx` (livré `dfea75f`).
- exclusions (déjà livrées `dfea75f`, non touchées) : `src/app/cotisations/nouveau/page.tsx`, `src/app/budget/nouveau/page.tsx`, `src/app/budget/[id]/page.tsx`.
- interdits : `src/lib/validation.ts` (lock `lock-t063-lirecorps-id`), `src/lib/autorisation.ts`, routes API, `*-form.tsx`, `limiteur.ts`, `erreurs.ts`, `drizzle/`.
- antécédent anti-collision : grep `cotisation|budget` dans `docs/lock-*.md` → locks existants ciblent routes API (`api/cotisations/*`, `api/budget/*`), formulaires (`*-form.tsx`) ou pages déjà livrées `dfea75f` ; `git status --porcelain` sur les 3 cibles → propre ; mtimes 2026-12-27/28 (pas chaud).
