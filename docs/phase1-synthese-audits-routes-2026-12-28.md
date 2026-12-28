# Synthèse audits routes — 2026-12-28

## Périmètre
- Audits lecture seule par lots (docs `phase1-constats-securite-routes-1..15-*` + audits antérieurs).
- Objectif: constater RBAC/validation/exposition sans modifier le code métier.

## Constats majeurs (GO code requis)
- `api/brevo/reserver-envoi`: clé interne comparée en `!==` (non timing-safe) + 500 expose nom env.
- `api/stripe/webhook`: signature vérifiée/corps brut OK, mais pas d'idempotence globale (rejeu `invoice.paid` => doublons possibles; autres événements partiellement non idempotents).
- `api/store/modules/[slug]/activer`: POST public sans auth/RBAC (activation par sousDomaine fourni).
- `api/push/abonnement`: session requise mais pas `verifierDroit`; DELETE supprime par endpoint sans filtre `utilisateurId` (IDOR potentiel) + upsert réassigne endpoint.
- Endpoints conteneur->registre sans auth forte (design à confirmer): `store/modules/mes-abonnements` (GET par clientId), `licence/verifier` (GET par clientId), `sav/tickets` (GET/POST branches clientId), `sav/tickets/[id]/messages` (branche clientId).

## Conformes (échantillon représentatif)
- Routes métier internes majoritairement: `verifierDroit` en entrée, Zod/`validerCorps` sur mutations, `supprimerParId`/helpers audit/conflit version, RLS `clauseResponsable` sur ressources concernées.
- API publique v1: `verifierDroitApiV1` + validation liste/corps + erreurs RFC7807.
- `api/cles-api*` registre: garde clé interne timing-safe + validation Zod/scopes.
- `api/health`: public, sans fuite détail DB.

## Écarts convention / à noter
- Routes `/api/moi/*` et push/preferences: contrôles session/rôle ad hoc (pas `verifierDroit` table-wide) — parfois cohérent avec scope utilisateur, mais à valider.
- Noms scripts `check:*` dans docs vs `package.json` à réaligner.

## Limites
- Audit statique lecture seule; pas de tests d'exploitation.
- Plusieurs chemins audités inexistants (inventaire opportuniste).