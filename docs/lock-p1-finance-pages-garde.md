# Lock — P1 garde de rôle pages budget/cotisations (COORD1-vague5)

- statut : `libéré` — 2026-12-31 : correctifs livrés et commités (`dfea75f`, 4 fichiers : 3 pages + lock), QA complète verte (lint 0, 688/688 tests, tsc 0, build 0). Note : la staging area était partagée (WIP d'autrui staged) → déstassage ciblé des 8 routes API d'autrui avant commit, ajout strict fichier par fichier, aucun `git add -A`.
- owner : `COORD1-vague5`
- horodatage : 2026-12-31 (GO COORD1, arbitrage E06 : « page servant des données sans garde = P1, correction exigée »)
- périmètre (3 fichiers UNIQUEMENT) :
  - `src/app/budget/[id]/page.tsx`
  - `src/app/budget/nouveau/page.tsx`
  - `src/app/cotisations/nouveau/page.tsx`
- correctifs : garde de rôle serveur (`estAutorise` + `redirect("/")`, recopie du pattern `src/app/pilotage/page.tsx:63-77`) en tête de handler avant toute requête/rendu ; validation uuid locale (`z.string().uuid()`, SANS importer `idSchema` — lock `lock-t063-lirecorps-id` actif sur `src/lib/validation.ts`).
- interdits : `src/lib/validation.ts`, `src/lib/autorisation.ts`, `src/db/**`, routes API, formulaires (`budget-form.tsx`, `cotisation-form.tsx`), migrations.
- antécédent anti-collision : grep `budget|cotisation` dans `docs/lock-*.md` → aucun lock actif couvrant ces 3 pages (les locks `budget`/`cotisation` existants ciblent les routes API `api/budget/*`, `api/cotisations/*` ou les formulaires) ; `git status --porcelain` sur les 3 fichiers → propre avant intervention ; mtimes 2026-12-27 (pas chaud).
