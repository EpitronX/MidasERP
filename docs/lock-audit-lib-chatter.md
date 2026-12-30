# Lock — Audit chatter (lib)

- **Id coordonnateur** : coord-20261229-233403-do0t
- **Slug** : audit-lib-chatter
- **Cible verrouillée** : `src/lib/chatter.ts`
- **Horodatage (date-heure locale)** : 2026-12-30 01:57
- **Statut** : **libéré** — libéré le 2026-12-30 02:11 — audit P1 livré

## Périmètre

Audit P1 en lecture seule du cœur du chatter (lib) :

- segmentation de corps (`segmenterCorpsMessage`)
- parsing des mentions `@Nom(uuid)` (`MENTION_REGEX`, `extraireIdsMentionnes`, `jetonMention`)
- `tableDroitPour` et cohérence avec la `MATRICE` (`src/lib/autorisation.ts`)
- whitelist d'entités (`CHATTER_ENTITES`, `estEntiteChatterValide`)
- validation des types d'entité, rendu texte (XSS via `segmenter`), gestion des erreurs

Contexte consulté (non modifié) : `src/lib/autorisation.ts`, `src/lib/texte-riche.ts`,
`src/lib/chatter-tables.ts`, `src/lib/validation.ts`, `src/app/api/chatter/**`,
`src/components/chatter/chatter.tsx`, `src/app/notifications/mentions-notifications.tsx`,
`src/db/schema-metier.ts`.

## Constats P1 déjà consignés ailleurs (hors périmètre de ce lock)

1. `src/app/api/chatter/route.ts:140-142` — `entiteId` non validé UUID → erreur de cast
   Postgres `22P02` (500 au lieu de 400) sur GET et POST (déjà relevé dans
   `docs/coord-coord-20261229-235032-RIAT-report.md`).
2. `src/app/api/chatter/route.ts:100-105` + `src/lib/chatter.ts:34` — ids de mention non
   validés UUID (36 caractères `[0-9a-f-]` acceptés) → `22P02` **après** insertion du message
   (écriture partielle, retry en doublon) — même source, toujours présent.
