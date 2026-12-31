# Lock T-089 — gardes RSC des pages `*/nouveau`

- id / owner : `coord-20261230-160431-c411`
- tâche : T-089 (`docs/coord-tasks.md`, P3)
- branche : `phase-2-conception-design`
- horodatage : `2026-12-31T08:15:00+01:00`
- statut : annulé — 2026-12-31T08:35:00+01:00 — T-089 ANNULE par COORD1 (requalification 2026-031, conversion RSC = nouveau chantier sous GO explicite) — 0 page editée (1 agent STOP CONFLIT + 6 interrompus) — voir rapport c411 section VAGUE 18
- mode : audit inventaire puis garde RSC (1 thread)
- QA avant commit : `lint` + `test` + `tsc` + `build`

## Périmètre (pages retenues à l'étape 4 — HORS zones interdites)

7 pages `src/app/**/nouveau/page.tsx` sans garde (`estAutorise|verifierJetonSession|obtenirSession|redirect`) :

1. `src/app/artistes/nouveau/page.tsx`
2. `src/app/evenements/nouveau/page.tsx`
3. `src/app/lieux/nouveau/page.tsx`
4. `src/app/questionnaires/nouveau/page.tsx`
5. `src/app/utilisateurs/nouveau/page.tsx`
6. `src/app/communaute/nouveau/page.tsx`
7. `src/app/whatsapp-groupes/nouveau/page.tsx`

### Constat d'inventaire important (à traiter dans la phase « garde »)

Ces 7 pages sont **toutes `"use client"`** (ligne 1 vérifiée) : ce ne sont pas des pages serveur.
La garde RSC (`verifierJetonSession` + `estAutorise` + `redirect`, patron `documents/page.tsx`)
n'est donc pas applicable en l'état — elle exige une conversion en Server Component (ou une
garde de layout côté serveur). Point de vigilance signalé au coordinateur ; aucune page n'est
éditée tant que ce lock est `locké`.

## Exclusions (signalement, hors périmètre)

- `src/app/contacts/nouveau/page.tsx` — **ZONE INTERDITE** (`contacts/`), aussi `"use client"`.
- `src/app/pages-publiques/nouveau/page.tsx` — **GREY** (affinité vitrine), aussi `"use client"`.

Autres pages `*/nouveau` sans garde mais hors cible : aucune (les 23 pages `*/nouveau` globées
donnent exactement les 9 citées par T-089, dont 2 exclues ci-dessus).

## Zones interdites (ne pas toucher sous ce lock)

- `src/app/contacts/**` (et `src/app/documents/**`, `src/app/prospection/**`, `src/app/support/**`)
- `src/app/vitrine*` (pages publiques / affinité vitrine, dont `src/app/pages-publiques/**`)
- finance : `src/app/finance/**` / pages finances (locks voisins `lock-p1-finance-pages-garde`)

## Contrôle de concurrence (re-scan `docs/lock-*.md`, étape 2)

Aucun lock `statut: locké` ne couvre les 7 cibles. Locks actifs constatés et hors périmètre :
`lock-drizzle` (drizzle/), `lock-t025-migration-doublon-0022` (drizzle/0022), `lock-t056`
(`src/lib/erreurs.ts`), `lock-t024-limiteur-multi-instance` (`src/lib/limiteur.ts`),
`lock-champversion-*` (forms paiement/financement/échange/cotisation/budget/adherent),
`lock-p1b-materiel-form-version` (composant materiel), `lock-t007-correction-auth`
(`src/lib/auth.ts`) et les locks API/routes voisins. Le lock audit `lock-audit-23vr-artistes-nouveau.md`
(qui cite `artistes/nouveau/page.tsx`) est `statut: libéré`.

## Libération

Libérer après livraison de la garde (QA 4/4 verte + commit) — cf. ligne T-089 de `docs/coord-tasks.md`.
