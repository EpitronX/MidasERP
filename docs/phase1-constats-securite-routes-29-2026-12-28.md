# Constats sécurité routes (lot 29) — 2026-12-28

## Conformes
- `api/adherents` GET/POST: verifierDroit lecture/ecriture, POST Zod + creerAvecAudit (whitelist champs).
- `api/adherents/[id]` GET/PATCH/DELETE: GET/PATCH verifierDroit, PATCH Zod+version+modifierAvecAudit, DELETE via supprimerParId.
- `api/consentements` GET/POST: verifierDroit lecture/ecriture, POST Zod + creerAvecAudit.
- `api/consentements/[id]` GET/PATCH/DELETE: GET/PATCH verifierDroit, PATCH Zod+version+modifierAvecAudit, DELETE via supprimerParId.

## Sensible / à valider
- `api/cotisations/[id]/paiement` POST: verifierDroit ecriture, pas de validation corps/id, préconditions Stripe/existence/non déjà payé; URLs retour basées sur header `Host` (confiance infra).
