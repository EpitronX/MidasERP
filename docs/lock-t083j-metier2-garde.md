# Lock — T-083J garde de rôle RSC questionnaires/pages-publiques/prospection/parametres-vitrine (COORD1 GO)

- id : `lock-t083j-metier2-garde`
- owner : `COORD1-vague6`
- statut : `libéré`
- horodatage : 2026-12-31T02:10:00+01:00 (création)
- Libéré : 2026-12-31T02:12:00+01:00 — commit `069f73a`
  `fix(metier): T-083J garde de role RSC questionnaires/pages-publiques/prospection/vitrine/modules-actifs (GO COORD1)`
  (9 fichiers : 8 pages + ce lock, ajout explicite fichier par fichier,
  aucune capture de WIP d'autrui). QA : lint ✓, 716 tests ✓ (84 fichiers),
  `tsc --noEmit` ✓, `build` ✓. Les 4 tables retenues existent dans la
  MATRICE → garde `estAutorise` standard sur les 8 pages, aucun fallback
  admin. `idSchema.safeParse` → `notFound()` ajouté avant select sur les
  4 pages `[id]` (questionnaires, statistiques, pages-publiques, prospection).
  `src/app/modules-actifs/page.tsx` NON édité (lock voisin actif, voir ci-dessous).
- Branche : `phase-2-conception-design`
- Tâche : T-083 vague 6B — garde de rôle RSC en tête de handler (AVANT toute
  requête) : `cookies()` → `verifierJetonSession(...)` →
  `!session || !estAutorise(session.role, "<table>", "lecture")` →
  `redirect("/")` (patron `src/app/documents/page.tsx:29-35`), +
  `idSchema.safeParse(id)` → `notFound()` avant le select sur les pages `[id]`.
- Périmètre (8 fichiers UNIQUEMENT) :
  - `src/app/questionnaires/page.tsx` (table MATRICE : `questionnaires`)
  - `src/app/questionnaires/[id]/page.tsx` (`questionnaires` + idSchema)
  - `src/app/questionnaires/[id]/statistiques/page.tsx` (`questionnaires` + idSchema)
  - `src/app/pages-publiques/page.tsx` (table MATRICE : `pagesPubliques`)
  - `src/app/pages-publiques/[id]/page.tsx` (`pagesPubliques` + idSchema)
  - `src/app/prospection/page.tsx` (table MATRICE : `campagnesProspection`)
  - `src/app/prospection/[id]/page.tsx` (`campagnesProspection` + idSchema)
  - `src/app/parametres-vitrine/page.tsx` (table MATRICE : `vitrineInformations`)
  - `docs/lock-t083j-metier2-garde.md` (ce lock)
- **EXCLU — STOP sous-famille `modules-actifs`** : le lock
  `docs/lock-audit-4b17-page-modules-actifs.md` est `statut: locké`
  (owner `coord-20261230-160429-4b17`, cible `src/app/modules-actifs/page.tsx`,
  créé 2026-12-31 02:03) → règle Étape 0 = STOP. Ce lock est signalé
  `lock-orphelin` par le polling (`docs/conflits.md`, `docs/coord-status.md`,
  owner sans heartbeat actif) mais le polling est « observation seule — aucun
  arbitrage » : seul COORD1 peut libérer/annuler `lock-audit-4b17-page-modules-actifs`.
  `src/app/modules-actifs/page.tsx` (table MATRICE prévue : `abonnementsModules`)
  reste à faire après arbitrage.
- Exclus (interdits) : routes API (`src/app/api/**`), `*-form.tsx`,
  `src/lib/validation.ts` (import `idSchema` seul), `src/lib/limiteur.ts`,
  `src/lib/erreurs.ts`, `drizzle/`, `src/lib/modules-client.ts`,
  `src/app/*/{nouveau,nouvelle}` (client).
- Étape 0 (contrôle préalable) : grep `docs/lock-*.md` sur
  `questionnaire|pages-publiques|prospection|vitrine|modules-actifs` →
  locks actifs (`locké`) citant une cible : **uniquement**
  `lock-audit-4b17-page-modules-actifs` (voir ci-dessus). Les locks voisins
  sont `libéré` : `lock-audit-ff3b-pages-publiques` (les 2 pages publiques),
  `lock-c1-modules-page-garde` (périmètre `src/app/modules/page.tsx`,
  `modules-actifs/**` explicitement INTERDITS — mais lock clos),
  `lock-audit-4b17-questionnaire-stats` (vise `src/lib/questionnaire-stats.ts`),
  `lock-t083g-secrets-garde` (autres pages). `git status --porcelain` sur les
  8 cibles → propres (0 ` M` chaud) ; mtimes 2026-12-27 (froids).
  WIP `src/app/api/store/modules/*` : dernier fichier 1:45 (> 10 min) et
  working tree propre → route API jamais éditée.
- Les 5 tables MATRICE existent dans `src/lib/autorisation.ts`
  (`questionnaires`:135, `pagesPubliques`:127, `vitrineInformations`:131,
  `abonnementsModules`:195, `campagnesProspection`:226) → garde `estAutorise`
  standard, aucun fallback admin nécessaire.

Personne d'autre ne doit éditer ces 8 fichiers tant que ce lock est `locké`.
