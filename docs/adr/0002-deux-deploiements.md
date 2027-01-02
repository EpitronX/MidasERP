# ADR 0002 - Deux déploiements, isolation par infrastructure

- **Date** : 2026-12-27
- **Statut** : accepte

## Contexte

Le même codebase sert deux usages :

1. le **registre central** (un VPS, Traefik dans `infra/`), qui gère les
   clients, abonnements, tarifs, clés API, tickets et le store ;
2. un **conteneur client** avec son propre PostgreSQL dédié.

Les tables métier (`src/db/schema-metier.ts`) et les tables du registre
(`src/db/schema.ts`) cohabitent dans le code mais pas dans les mêmes données
d'exploitation. Plusieurs branches récentes et le document maître évoquent un
mode multi-tenant.

## Décision

- Conserver l'isolation **par infrastructure** comme mode par défaut : un
  client, un conteneur, une base.
- Ne jamais ajouter de filtre applicatif `client_id` aux tables métier.
- Les appels d'un conteneur client vers le registre (`REGISTRE_URL` et
  `CLIENT_ID`, modules `*-registre.ts`, cache, proxy `/api/parametres-api/*`
  et `/api/support/*`) restent **non bloquants** : le conteneur doit continuer
  à fonctionner si le registre est absent ou non configuré.
- Les secrets central-only (`BREVO_QUOTA_CLE_INTERNE`,
  `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET`) ne sont pas supposés
  présents sur un conteneur client.

## Conséquences

- Isolation forte et simple à raisonner : pas de fuite inter-clients par oubli
  de filtre SQL.
- Une évolution de schéma s'applique par client via les migrations au
  démarrage de son conteneur.
- Toute fonctionnalité qui exige une vue consolidée multi-clients se fait côté
  registre ou hors ligne, jamais par requête inter-clients.

## Alternatives

- Multi-tenant partagé unique avec `client_id` partout : écarté par défaut,
  risque de fuite et réécriture massive des tables. Étudié comme option dans
  l'ADR 0003 sans être retenu à ce stade.
