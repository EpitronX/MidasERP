# Spécification fonctionnelle — Module adhésions, cotisations, paiements Stripe

## Objectif
Gestion des adhésions, cotisations, paiements en ligne et webhooks Stripe idempotents.

## Rôles et droits (matrice RBAC)
| Rôle | lecture cotisations | écriture cotisations | suppression cotisations | paiement |
|------|-------------------|---------------------|----------------------|----------|
| administrateur | ✅ | ✅ | ✅ | ✅ |
| gestionnaire | ✅ | ✅ | ✅ | ✅ |
| mc | ❌ | ❌ | ❌ | ❌ |
| artiste | ❌ | ❌ | ❌ | ❌ |
| pilotage | ✅ (KPI uniquement) | ❌ | ❌ | ❌ |
| editeur | ❌ | ❌ | ❌ | ❌ |

## Règles métier
- Webhook Stripe : idempotence (éviter double-marquage payé).
- Cotisation liée à un utilisateur et une période.
- Paiement confirmé par le jeton Stripe (source de vérité).
- Dégradation silencieuse si `STRIPE_WEBHOOK_SECRET` absent (cron sans action).

## Endpoints API
- GET /api/cotisations, /api/cotisations/[id]
- POST /api/cotisations, PATCH /api/cotisations/[id]
- DELETE /api/cotisations/[id] (409 FK si liée à un paiement)
- POST /api/cotisations/[id]/paiement
- POST /api/stripe/webhook (idempotent, secret Stripe)

## Garde-fous
- Webhook Stripe idempotent (clé de idempotence Stripe + vérification signature).
- Pas de secret Stripe en dur dans le code.
- Validation corps zod.

---
Statut : À faire