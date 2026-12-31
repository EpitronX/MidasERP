# Lock — T-084V1 bouton suppression conditionné au droit whatsapp-groupes (COORD1 GO)

- id : `lock-t084v1-whatsapp`
- owner : `COORD1-vague7`
- statut : `libéré`
- horodatage : 2026-12-31 (création)
- Libéré : 2026-12-31 — commit `0827e1f`
  `fix(ui): T-084V1 bouton suppression conditionne au droit whatsapp-groupes (GO COORD1)`
  (2 cibles + ce lock, ajout explicite).
  QA : lint ✓, 86 fichiers / 736 tests ✓, `tsc --noEmit` ✓, `build` ✓.
- Branche : `phase-2-conception-design`
- Tâche : T-084V1 — passer la prop `peutSupprimer` du droit MATRICE
  `whatsappGroupes`/`suppression` de la page `[id]` au formulaire, puis
  `afficher={peutSupprimer}` au `<BoutonSuppression>`.
- Prérequis (V0) : `bouton-suppression.tsx` accepte `afficher?: boolean = true` (`eca8d67`).
- Périmètre (2 fichiers UNIQUEMENT) :
  - `src/app/whatsapp-groupes/[id]/page.tsx`
  - `src/app/whatsapp-groupes/[id]/groupe-whatsapp-form.tsx`
  - `docs/lock-t084v1-whatsapp.md` (ce lock)
- Exclus (interdits) : `src/app/whatsapp-groupes/nouveau/**` (client),
  `src/app/whatsapp-groupes/nouveau-groupe-form.tsx` (WIP non tracké d'autrui),
  routes API (`src/app/api/**`, dont `api/whatsapp-groupes/route.ts` WIP),
  `bouton-suppression.tsx` (V0 déjà livré).
- Étape 0 (contrôle préalable) : grep `docs/lock-*.md` sur `whatsapp` →
  `lock-t083g-secrets-garde` `libéré`, `lock-t089-gardes-nouveau` annulé ;
  aucun lock `locké` ne cite les 2 cibles. `git status --porcelain` sur les
  2 cibles → propres (0 ` M` chaud).

Personne d'autre ne doit éditer ces 2 fichiers tant que ce lock est `locké`.
