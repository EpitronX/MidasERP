# Lock — T-083B garde de rôle RSC pages paiements (vague 6A)

- statut : `libéré` — 2026-12-31 : correctifs livrés et commités (`3a40e60`, 4 fichiers : 3 pages + lock), QA complète verte (lint 0, 708/708 tests, tsc 0, build 0 ; 2 warnings build préexistants hors périmètre). Staging area vérifiée : aucun WIP staged d'autrui, ajout explicite fichier par fichier, aucun `git add -A`.
- owner : `COORD1-vague6`
- slug : `t083b-paiements-garde`
- tâche : T-083B (vague 6A, famille paiements)
- branche : `phase-2-conception-design`
- horodatage : 2026-12-31
- périmètre (3 fichiers UNIQUEMENT) :
  - `src/app/paiements/page.tsx` (droit `lecture`)
  - `src/app/paiements/[id]/page.tsx` (droit `lecture` + `idSchema.safeParse` → `notFound()`)
  - `src/app/paiements/nouveau/page.tsx` (droit `ecriture`)
- correctifs : garde de rôle serveur en tête de handler AVANT toute requête (`cookies()` → `verifierJetonSession(...)` → `!session || !estAutorise(session.role as Role, "paiements", "<droit>")` → `redirect("/")`), recopie du patron `src/app/documents/page.tsx:29-35` / `src/app/contacts/page.tsx:13-23`. MATRICE `src/lib/autorisation.ts:54-58` = référence ; aucun rôle ad hoc.
- interdits : `src/lib/validation.ts` (écriture ; import `idSchema` en lecture seule autorisé), routes API, `src/app/paiements/paiement-form.tsx`, `limiteur.ts`, `erreurs.ts`, `drizzle/`.
- contrôle prébalable (étape 0) : grep `paiement` dans `docs/lock-*.md` → aucun lock `locké` ne couvre les 3 pages (locks `paiement-*` existants = API route store / formulaire, fichiers distincts, statut `libéré`) ; `git status --porcelain -- src/app/paiements/` → vide ; mtimes 2026-12-27/28 (pas chauds).
