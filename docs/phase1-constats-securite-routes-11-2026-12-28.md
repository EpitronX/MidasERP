# Constats sécurité routes (lot 11) — 2026-12-28

## Conformes
- `api/cotisations` GET/POST: verifierDroit lecture/ecriture, POST Zod + creerAvecAudit.
- `api/cotisations/[id]` GET/PATCH/DELETE: GET/PATCH verifierDroit, PATCH Zod+version+modifierAvecAudit, DELETE via supprimerParId.
- `api/mouvements/[id]` GET/PATCH/DELETE: GET/PATCH verifierDroit, PATCH Zod+version+modifierAvecAudit (whitelist champs), DELETE via supprimerParId.

## Inexistants
- `api/avoirs/[id]/route.ts`
- `api/categories/[id]/route.ts`
