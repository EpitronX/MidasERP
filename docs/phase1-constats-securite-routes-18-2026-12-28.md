# Constats sécurité routes (lot 18) — 2026-12-28

## Sensible / design à confirmer
- `api/store/modules/[slug]/executer` POST: aucune auth session/signature/verifierDroit. Confiance sur `clientId` body (validé schéma). Contrôles métier: module approuvé, abonnement actif client+module, version WASM approuvée, client existant. Exécution sandbox avec capacités approuvées. Risque si endpoint exposé hors réseau interne.

Rien d'autre.
