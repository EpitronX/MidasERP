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

## Lots 23-36 (2026-12-28)

### Lots 23-27
- Webhooks: `api/webhooks/abonnements`, `api/webhooks/universign`.
- Imports: `api/releves/import`.
- Public: `api/public/contacts`, `api/public/billets`, `api/public/evenements`, `api/public/lieux`, `api/public/docs`.
- Panier/commande: `api/panier/commander`.
- Store: `api/store/signalements`.
- Vitrine: `api/vitrine-informations`.
- Recherche: `api/recherche-entreprises`.

### Lots 28-31
- Documents: `api/documents/[id]/signature`.
- Chatter: pièces jointes (`api/chatter/.../pieces-jointes`).
- Adhérents: `api/adherents`, `api/adherents/[id]/consentements`, `api/adherents/[id]/cotisation/paiement`.
- Diffusion: `api/diffusion/plateformes`, `api/diffusion/echanges`, `api/diffusion/[id]`.
- Événements: `api/evenements/[id]/diffusion`.
- Finance/ressources: `api/financements`, `api/materiel`.

### Lots 32-36
- Public: `api/public/docs` + `api/public/panier` (audit complémentaire), `api/public/v1/billets`, `api/public/v1/contacts`, `api/public/v1/evenements`, `api/public/v1/lieux`.
- Support: `api/support/tickets/[id]/messages`.
- Améliorations: `api/demandes-amelioration`.
- Modules: `api/modules`, `api/modules/[id]/executer`, `api/modules/wasm`, `api/modules/[id]/revue`.
- Questionnaires: `api/questionnaires/[id]/questions/[qid]`.
- Contacts: `api/contacts/export`.
- Pages publiques: `api/pages-publiques/[id]/renouveler`.

### Risques notables ajoutés
- `api/panier/commander` (public): absence d'anti-abus/idempotence; construction d'URLs dépendante de l'en-tête `Host`.
- `api/public/docs`: absence de handler d'authentification (exposition à confirmer selon design attendu).
- `api/documents/[id]/signature`: race possible sur le statut + retour prestataire en erreur 502 à traiter côté robustesse.
- Chatter (pièces jointes): vérification d'existence avant contrôle RBAC (ordre à sécuriser).
- `api/adherents/[id]/cotisation/paiement`: URLs construites à partir de `Host`.
- `api/questionnaires/[id]/questions/[qid]`: pas de contrôle d'appartenance explicite entre `id` (questionnaire) et `qid` (question).
- `api/modules/[id]/executer`: écart entre commentaire ("admin") et contrôle effectif (lecture) à clarifier.
- `api/demandes-amelioration`: pattern d'autorisation ad hoc (hors `verifierDroit` standard).
- `api/pages-publiques/[id]/renouveler`: absence d'idempotence.

### Coordination / locks
- Locks actifs à respecter (ne pas modifier ces périmètres en parallèle): `COORD2` et autres lots actifs `22`, `23`, `25`, `30`.
