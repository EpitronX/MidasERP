# Lock — T-083D garde de rôle RSC mouvements/echeances/financements/dons

- **id** : `lock-t083d-finance2-garde`
- **owner** : `COORD1-vague6`
- **statut** : `libéré` — 2026-12-31 : 8 pages livrées (garde de rôle RSC + `idSchema.safeParse` sur les 3 pages `[id]`), QA complète verte (lint 0, 708/708 tests, tsc 0, build 0). **Note anti-collision** : la staging area étant partagée, ces 9 fichiers (8 pages + lock) ont été embarqués dans le commit concurrent `7aa62c3` (`docs(lock): T-083G libere lock secrets-garde`) au lieu d'un commit dédié — contenu identique à celui prévu, historique non réécrit (HEAD partagé, pas d'amend/force push). Second balayage : mon commit de libération `774c345` a à son tour embarqué 10 fichiers déjà staged par l'agent `eaa3` (rapports/heartbeat/adherents/consentements) — contenu d'autrui préservé intact dans l'historique, aucune perte, aucune réécriture a posteriori (HEAD concurrent actif).
- **branche** : `phase-2-conception-design`
- **horodatage** : 2026-12-31 (GO COORD1, vague 6A)
- **périmètre (écriture, 8 fichiers UNIQUEMENT)** :
  - `src/app/mouvements/page.tsx`
  - `src/app/mouvements/[id]/page.tsx`
  - `src/app/echeances/page.tsx`
  - `src/app/echeances/[id]/page.tsx`
  - `src/app/financements/page.tsx`
  - `src/app/financements/[id]/page.tsx`
  - `src/app/dons/page.tsx`
  - `src/app/dons/nouveau/page.tsx`
- **correctif** : garde de rôle serveur en tête de handler, AVANT toute requête : `cookies()` → `verifierJetonSession(...)` → `!session || !estAutorise(session.role as Role, "<table>", "<droit>")` → `redirect("/")` (patron `src/app/documents/page.tsx:29-35` / `src/app/budget/[id]/page.tsx` livré `dfea75f`). Tables/droits : `mouvements`/`echeances`/`financements`/`dons` en `lecture` (listes et `[id]`), `dons` en `ecriture` pour `dons/nouveau`. Sur les 4 pages `[id]` : `idSchema.safeParse` → `notFound()` avant le select.
- **interdits** : `src/lib/validation.ts` (lock T-063), routes API, `*-form.tsx`, `limiteur.ts`, `erreurs.ts`, `drizzle/`.
- **anti-conflit (étape 0)** : glob `docs/lock-*.md` grep `mouvement|echeance|financement|don` → locks existants ciblent les routes API, les formulaires `*-form.tsx` ou sont `libéré` ; aucun ne couvre les 8 pages. `git status --porcelain --` sur les 8 cibles → vide (pas de WIP chaud) ; mtimes 2026-12-27 (pas chauds).
