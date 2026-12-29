# Constats sécurité routes (lot 30) — 2026-12-28

## Conformes
- `api/diffusion-plateformes` GET/POST: verifierDroit lecture/ecriture, POST Zod + insert whitelist.
- `api/diffusion-plateformes/[id]` PATCH/DELETE: PATCH verifierDroit ecriture + Zod + update whitelist; DELETE via supprimerParId.
- `api/echanges` GET/POST: verifierDroit lecture/ecriture, POST Zod + creerAvecAudit (whitelist).
- `api/echanges/[id]` GET/PATCH/DELETE: GET/PATCH verifierDroit, PATCH Zod+version+modifierAvecAudit, DELETE via supprimerParId.
- `api/diffusion/[id]` PATCH: verifierDroit evenements ecriture, Zod, update whitelist (`statut`,`url`,`dateFaite` calculée serveur) puis recalcul avancement diffusion.

Rien d'autre.