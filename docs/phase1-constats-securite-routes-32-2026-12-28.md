# Constats sécurité routes (lot 32) — 2026-12-28

## Public / exposition
- `api/public/docs` GET: handler sans auth/RBAC (aucun verifierDroit/verifierDroitApiPublique visible), retourne la spec OpenAPI 3.1 générée en mémoire; expose la surface `/api/public` (sécurité déclarée Bearer + scopes). Doc descriptive, pas contrôle d'accès sur les routes décrites.

## Sensible (public métier/paiement)
- `api/store/panier/commander` POST: public par conception (pas de verifierDroit/session), validation Zod (`commandeModuleSchema`), résolution client par `sousDomaine`, modules approuvés vérifiés/prix calculé côté serveur, création commande+lignes en transaction, session Stripe Checkout `subscription`. Points à valider: URLs retour construites depuis header `Host` (confiance infra), pas d'anti-abus/rate-limit/idempotency visible, commande peut rester en base si Stripe échoue (statut `echouee`).

Rien d'autre.