# Constats sécurité routes (lot 31) — 2026-12-28

## Conformes
- `api/financements` GET/POST: verifierDroit lecture/ecriture, POST Zod + creerAvecAudit (whitelist + défauts).
- `api/financements/[id]` GET/PATCH/DELETE: GET/PATCH verifierDroit, PATCH Zod+version+modifierAvecAudit, DELETE via supprimerParId.
- `api/materiel` GET/POST: verifierDroit lecture/ecriture, POST Zod + creerAvecAudit.
- `api/materiel/[id]` GET/PATCH/DELETE: GET/PATCH verifierDroit, PATCH Zod+version+modifierAvecAudit, DELETE via supprimerParId.

## À noter
- `api/evenements/[id]/diffusion` GET: verifierDroit evenements lecture, pas de validation format `id`; 404 si événement absent. Effet de bord sur GET: crée à la volée les lignes de diffusion manquantes puis relit (migration additive), retourne `lignes + avancement`.
