# Lock — Audit C411 : src/db/schema.ts

- **id / owner** : `coord-20261230-160431-c411`
- **cible** : `src/db/schema.ts` (schéma du registre central)
- **horodatage** : `2026-12-30T19:10:00+01:00`
- statut : libéré — libéré le 2026-12-30T19:40:00+01:00 — audit P1 livré (3 P1 / 7 P2 / 9 P3 / 3 Info) — voir docs/coord-20261230-160431-c411-report.md, section VAGUE 6
- **mode** : AUDIT P1 LECTURE SEULE (0 modification code, 0 commande npm, 0 commit)

## Exclusions (périmètre hors audit)

- contacts
- documents
- prospection
- support
- webhooks
- vitrine
- finance/lot25
- `src/lib/auth.ts`
- panier

## Notes de périmètre

- `src/db/schema-metier.ts` et `src/db/schema-audit.ts` sont couverts par d'autres audits — lecture contextuelle de `schema.ts` strictement limitée à ce fichier.
