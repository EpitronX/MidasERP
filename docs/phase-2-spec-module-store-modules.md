# Spécification fonctionnelle — Store modules & panier

## Objectif
Catalogue de modules, souscription, paiement Stripe, exécution WASM sandbox.

## Rôles et droits (matrice RBAC)
| Rôle | lecture modules | écriture modules | exécution modules | panier commander |
|------|----------------|-----------------|------------------|-----------------|
| administrateur | ✅ | ✅ | ✅ | ✅ |
| gestionnaire | ✅ | ✅ | ✅ | ✅ |
| mc | ✅ | ❌ | ❌ | ✅ |
| artiste | ❌ | ❌ | ❌ | ❌ |
| pilotage | ✅ (KPI uniquement) | ❌ | ❌ | ❌ |
| editeur | ❌ | ❌ | ❌ | ❌ |

## Règles métier
- Un conteneur client rejoint le registre via REGISTRE_URL + CLIENT_ID (non bloquant, repli propre).
- Exécution module : `clientId` du corps sans preuve = IDOR (P1 à corriger en architecture).
- Dégradation silencieuse si registre absent.
- WASM modules jamais servis en statique.

## Endpoints API
- GET /api/store/modules, /api/store/modules/[slug]
- POST /api/store/modules/[slug]/activer (gratuit, sous-domaine par corps = IDOR P1)
- POST /api/store/modules/[slug]/executer (S2S, clientId du corps = IDOR P1)
- POST /api/store/panier/commander

## Garde-fous
- Pas de `verifierDroit` sur les routes store (S2S conteneur→registre, D13).
- Dégradation silencieuse si REGISTRE_URL absent.

---
Statut : À faire (P1 IDOR/RBAC en attente architecture)