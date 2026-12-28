# Constats sécurité routes (lot 22) — 2026-12-28

## Conformes
- `api/questionnaires/[id]` GET/PATCH/DELETE: GET/PATCH verifierDroit, PATCH Zod + update whitelist, DELETE via supprimerParId.
- `api/budget/[id]` GET/PATCH/DELETE: GET/PATCH verifierDroit, PATCH Zod+version+modifierAvecAudit, DELETE via supprimerParId.
- `api/artistes/[id]` PATCH/DELETE: PATCH verifierDroit ecriture + Zod+version+modifierAvecAudit + clauseResponsable, DELETE via supprimerParId.
- `api/lieux/[id]` PATCH/DELETE: PATCH verifierDroit ecriture + Zod+version+modifierAvecAudit, DELETE via supprimerParId.

Rien d'autre.