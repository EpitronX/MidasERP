# Lock — T-083G garde de rôle RSC parametres/whatsapp/sav (COORD1 GO)

- id : `lock-t083g-secrets-garde`
- owner : `COORD1-vague6`
- statut : `libéré`
- horodatage : 2026-12-31T01:55:00+01:00 (création)
- Libéré : 2026-12-31T01:58:00+01:00 — commit `17e1b38`
  `fix(secrets): T-083G garde de role RSC parametres/whatsapp/sav (GO COORD1)`
  (7 fichiers : 6 pages + ce lock, ajout explicite fichier par fichier,
  aucune capture de WIP d'autrui).
  QA : lint ✓, 708 tests ✓, `tsc --noEmit` ✓, `build` ✓.
  Les 4 tables (`connecteursProspection`, `clesApi`, `whatsappGroupes`,
  `tickets`) existent dans la MATRICE → garde `estAutorise` standard sur
  les 6 pages, aucun fallback admin nécessaire. `idSchema.safeParse` →
  `notFound()` ajouté sur `whatsapp-groupes/[id]` et `sav/[id]` avant select.
- Branche : `phase-2-conception-design`
- Tâche : T-083 vague 6A — garde de rôle RSC en tête de handler (AVANT toute requête)
  sur 6 pages exposant secrets/PII : `cookies()` → `verifierJetonSession(...)` →
  `!session || !estAutorise(session.role, "<table>", "lecture")` → `redirect("/")`
  (patron `src/app/documents/page.tsx:29-35` / `src/app/erreurs/page.tsx:14-22`).
- Périmètre (6 fichiers UNIQUEMENT) :
  - `src/app/parametres-prospection/page.tsx` (table MATRICE : `connecteursProspection`)
  - `src/app/parametres-api/page.tsx` (table MATRICE : `clesApi`)
  - `src/app/whatsapp-groupes/page.tsx` (table MATRICE : `whatsappGroupes`)
  - `src/app/whatsapp-groupes/[id]/page.tsx` (table MATRICE : `whatsappGroupes` + `idSchema.safeParse` → `notFound()`)
  - `src/app/sav/page.tsx` (table MATRICE : `tickets`)
  - `src/app/sav/[id]/page.tsx` (table MATRICE : `tickets` + `idSchema.safeParse` → `notFound()`)
  - `docs/lock-t083g-secrets-garde.md` (ce lock)
- Exclus (interdits) : routes API (`src/app/api/**`), `src/lib/sav-registre.ts`,
  `*-form.tsx`, `src/lib/validation.ts` (lock T-063), `src/lib/limiteur.ts`,
  `src/lib/erreurs.ts`, `drizzle/`.
- Étape 0 (contrôle préalable) : grep `docs/lock-*.md` sur `parametre|whatsapp|sav`
  → aucun lock `locké` ne couvre les 6 cibles (locks voisins tous `libéré` :
  `lock-p1-support-pages-garde` vise `src/app/support/*` ≠ `src/app/sav/*`,
  `lock-b2-support-statut`, `lock-b2bis-support-idschema` libérés ;
  `lock-audit-23vr-parametres-api-nouvelle-cle` cible le formulaire, libéré).
  `git status --porcelain` sur les 6 cibles → propres (0 ` M` chaud).
- WIP : `src/app/api/whatsapp-groupes/route.ts` éventuellement chaud — jamais édité ici.

Personne d'autre ne doit éditer ces 6 fichiers tant que ce lock est `locké`.
