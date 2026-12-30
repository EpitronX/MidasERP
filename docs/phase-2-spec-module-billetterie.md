# Spécification fonctionnelle — Module billetterie & scan

## Objectif
Gestion complète des événements, billets, contrôles d'entrée et scan QR pour le module billetterie de MidasERP.

## Rôles et droits (matrice RBAC)
| Rôle | lecture billets | écriture billets | suppression billets | scan entrée |
|------|----------------|------------------|---------------------|-------------|
| administrateur | ✅ | ✅ | ✅ | ✅ |
| gestionnaire | ✅ | ✅ | ✅ | ✅ |
| mc | ✅ | ❌ | ❌ | ✅ |
| artiste | ❌ (scopé artiste_id) | ❌ | ❌ | ❌ |
| pilotage | ✅ (KPI uniquement) | ❌ | ❌ | ❌ |
| editeur | ❌ | ❌ | ❌ | ❌ |

## Règles métier
- Un billet appartient à un événement et un contact.
- Scan d'entrée : marque `scanneLe` et `scannePar` (idempotent, pas de double-scan).
- Le scan caméra est autorisé uniquement sur la page `/billets/scan` (exception iframe/headers sécurité).
- Isolation par conteneur client : pas de filtre `client_id` applicatif (D13).

## Endpoints API
- GET /api/billets (liste, scoped userId)
- GET /api/billets/[id] (détail, scoped)
- POST /api/billets (création, validation zod)
- PATCH /api/billets/[id] (modification, version optimiste)
- DELETE /api/billets/[id] (suppression, helper supprimerParId, 409 FK)
- POST /api/billets/[id]/entree (scan, anti double-scan, 204/200)

## Garde-fous
- Pas de `verifierDroit` manquant sur aucune route.
- Try/catch autour de tous les appels DB.
- Validation corps zod pour POST/PATCH.
- Dates format AAAA-MM-JJ.

---
Statut : À faire