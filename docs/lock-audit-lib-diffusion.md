# Lock — audit `src/lib/diffusion.ts`

- **id** : coord-20261229-233403-do0t
- **slug** : audit-lib-diffusion
- **cible** : `src/lib/diffusion.ts`
- **horodatage** : 2026-12-30 02:31 (date-heure locale)
- **statut** : libéré — libéré le 02:50 — audit P1 livré

Ce fichier atteste le verrou de l'audit : la cible est lue et analysée **sans
modification d'aucun fichier du dépôt** (lecture seule). Contexte minimal
autorisé : `src/lib/env.ts`, `src/app/api/evenements/route.ts`,
`src/app/api/evenements/[id]/diffusion/route.ts` (appelants),
`src/db/schema-metier.ts` (table `diffusion`).
