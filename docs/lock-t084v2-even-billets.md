# Lock — T-084V2 bouton suppression conditionné aux droits (événements + billets)

- tâche : T-084V2 (GO COORD1) — calqué sur T-084V1 mouvements (`2eb2b29`)
- owner : COORD1-vague7
- statut : `libéré`
- libéré : 2026-12-31 — livré commit `f70efef` (`fix(ui): T-084V2 bouton suppression conditionne aux droits evenements+billets (GO COORD1)`) — QA lint 0 / tests 86 fichiers 736/736 / tsc 0 / build 0 verts (2 warnings préexistants `src/lib/auth.ts` + `chatter/pieces-jointes` hors périmètre)
- horodatage : 2026-12-31 (session GO T-084V2)
- périmètre (4 fichiers) :
  - `src/app/evenements/[id]/page.tsx`
  - `src/app/evenements/[id]/evenement-form.tsx`
  - `src/app/billets/[id]/page.tsx`
  - `src/app/billets/billet-form.tsx`
- motif : page `[id]` → `const peutSupprimer = estAutorise(session.role as Role, "<table>", "suppression")`
  (tables `evenements`, `billets` — MATRICE admin seul) → prop ; formulaire → prop optionnelle
  `peutSupprimer?: boolean = true` → forward `afficher={peutSupprimer}`. `*/nouveau` inchangés.
- prérequis : V0 `eca8d67` (`bouton-suppression.tsx` accepte `afficher?: boolean = true`)

## Étape 0 (anti-conflit)

- grep `evenement`/`billet` dans `docs/lock-*.md` → locks citant les 4 cibles tous `libéré`
  (`lock-audit-4b17-page-evenements-id`, `lock-audit-4b17-page-billets-id`,
  `lock-t083i-metier-garde`, `lock-champversion-billet-form`, `lock-audit-hdz4-billets-entree`,
  `lock-audit-4b17-page-billets-nouveau`) ; aucun lock `locké` actif ne couvre ces fichiers.
- `git status --porcelain --` sur les 4 cibles → vide (pas de WIP chaud).
- mtimes : `evenements/[id]/page.tsx` 2026-12-31T02:06, `billets/[id]/page.tsx` 2026-12-31T02:06,
  `evenement-form.tsx` 2026-12-29T19:30, `billet-form.tsx` 2026-12-30T23:29 (pas chauds).

Personne d'autre ne doit éditer ces 4 fichiers tant que ce lock est `locké`.
