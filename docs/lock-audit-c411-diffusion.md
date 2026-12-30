# Lock audit — src/lib/diffusion.ts

- **id** : c411-diffusion
- **owner** : coord-20261230-160431-c411
- **cible** : `src/lib/diffusion.ts` (+ test s'il existe)
- **routes consommatrices (lecture seule)** : `src/app/api/diffusion/[id]/route.ts`, `src/app/api/evenements/[id]/diffusion/route.ts`
- **horodatage** : 2026-12-30T17:30:00+01:00
- statut : libéré — libéré le 2026-12-30T17:55:00+01:00 — audit P1 livré (voir docs/coord-20261230-160431-c411-report.md, section VAGUE 3)
- **mode** : AUDIT P1 LECTURE SEULE (0 modification de fichier code, 0 commande npm, 0 commit)

## Exclusions (hors périmètre)

contacts, documents, prospection, support, webhooks, vitrine, finance/lot25, src/lib/auth.ts, panier.

## Note de périmètre

`src/lib/diffusion-calcul.ts` est déjà audité (rapport c411 vague 2 ; locks existants `lock-audit-c411-diffusion-calcul.md`, `lock-audit-4b17-diffusion-calcul.md`) — périmètre strictement `src/lib/diffusion.ts`.
