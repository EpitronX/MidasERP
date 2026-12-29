# Constats sécurité routes (lot 20) — 2026-12-28

## Conformes
- `api/modules/guideline` POST: verifierDroit modules ecriture, Zod (version/contenu bornés), insert DB.
- `api/modules/signalements` GET: verifierDroit modules lecture, liste jointe sans pagination.
- `api/modules/signalements/[id]` PATCH: verifierDroit modules ecriture, Zod, update par id, trace `traitePar` session.
- `api/modules/[id]/suspendre` POST: verifierDroit modules ecriture, toggle statut par id, pas de body/validation.

## Notes
- Handlers modules registry utilisent verifierDroit; logique métier simple, peu de validation d'id.
