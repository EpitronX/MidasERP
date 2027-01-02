# ADR 0001 — Architecture : monolithe modulaire Next.js

- **Statut** : accepté
- **Date** : 2026-12-28

## Contexte

MidasERP est un ERP de gestion d'événements utilisé par plusieurs clients MIDAS, avec des exigences d'isolation des données, de coûts d'exploitation maîtrisés (déploiement sur un seul VPS central + conteneurs dédiés) et d'évolution par modules optionnels (Stripe, Brevo, DeepL, VAPID, WhatsApp, WASM, registre…).

## Décision

1. **Monolithe modulaire** : un seul codebase Next.js 16 (App Router, `output: "standalone"`) regroupant tous les modules métier. Pas de microservices ; la modularité est assurée par l'organisation en routes `/api/*`, pages `src/app/<module>` et fonctions pures `src/lib/`.
2. **Deux déploiements, un codebase** :
   - **Registre central** (un VPS, Traefik) : tables du registre dans `src/db/schema.ts` (clients, abonnements, tarifs, clés API, tickets, store…).
   - **Conteneur client dédié** + Postgres dédié par client : tables métier dans `src/db/schema-metier.ts`. Isolation **par infrastructure**, pas applicative.
3. **Pas de filtre `client_id` applicatif** : chaque conteneur client ne voit que ses propres données via sa propre base Postgres. Ne jamais ajouter de filtre `client_id` aux tables métier.
4. **Communication registre ↔ client** : le conteneur client joint le registre via `REGISTRE_URL` + `CLIENT_ID` (`src/lib/*-registre.ts`, cache, routes proxy). Ces appels sont non bloquants et se replient proprement (cache, valeurs par défaut, 404/403) si le registre est absent (D13).
5. **Modules optionnels à dégradation silencieuse** : toute intégration externe (Stripe, DeepL, Brevo, web-push, UniversalSign, WhatsApp, Extism/WASM, registre) doit se désactiver silencieusement si ses variables d'environnement manquent.
6. **Persistance** : Drizzle ORM + Postgres (`postgres.js`), migrations SQL additives versionnées dans `drizzle/`.

## Conséquences

- Simplifie le déploiement, les tests (unitaires uniquement, sans DB ni HTTP) et la maintenance : un seul artefact Docker pour tous les rôles (`app`, `cron`, `migrate`).
- L'isolation des données clients repose sur l'infrastructure (base dédiée par conteneur) ; une erreur de configuration d'infrastructure serait la seule source de fuite inter-clients.
- Les secrets sensibles restent centralisés (registre) ; ne pas supposer qu'ils sont injectés par compose côté client.
- Coût : le conteneur embarque tout le code, y compris les modules non activés (acceptable, désactivés à l'exécution).