# Constats sécurité routes (lot 10) — 2026-12-28

## Conformes
- `api/lieux` GET/POST: verifierDroit lecture/ecriture, POST Zod + creerAvecAudit.
- `api/mouvements` GET/POST: verifierDroit lecture/ecriture, POST Zod + creerAvecAudit; GET sans pagination.

## Inexistants
- `api/avoirs/route.ts`
- `api/categories/route.ts`
- `api/devis/route.ts`
- `api/devis/[id]/route.ts`

Rien d'autre.