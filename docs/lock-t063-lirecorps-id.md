# Lock — T-063 helper `lireCorps` + `idSchema`

- **id** : `coord-20261230-160431-c411`
- **owner** : `coord-20261230-160431-c411`
- **slug** : `t063-lirecorps-id`
- **tâche** : T-063 (P2)
- **branche** : `phase-2-conception-design`
- **horodatage** : 2026-12-31T04:05:00+01:00
- statut : libéré — libéré le 2026-12-31T07:00:00+01:00 — T-063 FAIT (8 commits, QA vert) — voir docs/coord-20261230-160431-c411-report.md, section VAGUE 16

## Périmètre

- **PHASE 1** : `src/lib/validation.ts` (+ `src/lib/validation.test.ts`) — création des helpers partagés `lireCorps` (corps JSON invalide → 400 `{ error }`) et `idSchema` (uuid).
- **PHASE 2** : application aux routes `src/app/api/**/[id]/route.ts` hors zones interdites — **1 fichier par agent**, sous lock dédié par fichier au moment du GO.

## Zones interdites (jamais par ce lock ni ses phases)

- contacts, documents, prospection, support, webhooks, vitrine
- finance / lot 25 : paiements, cotisations, budget, échéances, financements, stripe, devises
- `src/lib/auth.ts`
- panier

## Exclusions

- Tous fichiers couverts par un lock **actif** (`statut` contenant `locké`) au moment de chaque phase : exclus, à revérifier par `grep statut docs/lock-*.md` avant chaque vague de phase 2.

## QA avant commit

`npm run lint` → `npm test` → `npx tsc --noEmit` → `npm run build`

## Anti-conflit (à la prise)

- Ligne T-063 relue : `A_FAIRE` / `libre`.
- Re-scan `docs/lock-*.md` grep `src/lib/validation.ts` : aucun lock **actif** ne couvre la cible — `lock-audit-hdz4-validation.md` statut **libéré** ; les autres locks (`lock-champversion-*`, `lock-p1b-materiel-form-version`, `lock-audit-hdz4-*`, `lock-audit-validation-postfix`…) ne citent `validation.ts` qu'en **contexte lecture seule** ou sont libérés.
- avancement 2026-12-31T05:25:00+01:00 : phase 1 (helpers, f2bdc2b) + lots 1-3 (974e3ac, aece2a9, 9775f69) livrés = 22 routes [id] ; reste phase 2 : 33 routes racine (liste A) + store/commandes/[id] à arbitrer (Q111)
- note COORD1 : champ `horodatage` (début/création) `2026-12-31T04:05:00+01:00` (= 03:05:00Z) **futur même après conversion** (constat) — statut actif = dernière ligne de statut (L9) = `libéré` → règle « libéré = annotation seule, jamais d'heure réécrite » : correction NON appliquée (valeur d'origine intacte), aucune révocation (condition cumulée « toujours locké » non remplie) — mtime: 2026-12-31T00:48:25Z — COORD1 2026-12-31T02:48:30Z
