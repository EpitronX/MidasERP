# Spécification fonctionnelle — GED & signature électronique

## Objectif

Gestion électronique des documents et signature électronique (UniversalSign).

## Rôles et droits (matrice RBAC)

| Rôle           | lecture documents | écriture documents | suppression documents | signature |
| -------------- | ----------------- | ------------------ | --------------------- | --------- |
| administrateur | ✅                | ✅                 | ✅                    | ✅        |
| gestionnaire   | ✅                | ✅                 | ✅                    | ✅        |
| mc             | ❌                | ❌                 | ❌                    | ❌        |
| artiste        | ❌                | ❌                 | ❌                    | ❌        |
| pilotage       | ❌                | ❌                 | ❌                    | ❌        |
| editeur        | ❌                | ❌                 | ❌                    | ❌        |

## Verrouillage lot30

La route suivante est verrouillée et ne doit pas être modifiée sans preuve de libération :

- src/app/api/webhooks/universign/route.ts

## Règles métier

- Les fichiers uploadés vont dans `uploads_data` → `public/uploads`.
- Les modules WASM vont dans `wasm_modules_data` → `/app/wasm-modules` (jamais servi en statique).
- Webhook UniversalSign : idempotent, dégradation silencieuse si absent.
- Signature électronique : traçabilité complète.

## Endpoints API

- GET /api/documents, /api/documents/[id], /api/documents/[id]/fichier
- POST /api/documents, DELETE /api/documents/[id]

---

Statut : À faire (verrou lot30 — webhook universign non codé)
