# Constats sécurité routes (lot 9) — 2026-12-28

## Conformes
- `api/artistes` GET/POST: verifierDroit lecture/ecriture, GET clauseResponsable, POST Zod + creerAvecAudit.
- `api/parametres-api/cles/[id]` PATCH: verifierDroit clesApi suppression, proxy registre revoquerMaCleApi, 503 si échec, 204 succès.

## Inexistants
- `api/depenses/route.ts`
- `api/factures/route.ts`
- `api/factures/[id]/route.ts`
- `api/revalidate/route.ts`

Rien d'autre.