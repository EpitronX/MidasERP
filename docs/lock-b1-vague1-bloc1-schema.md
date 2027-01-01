# Lock — B1 Vague 1 Bloc 1 : Schéma

- **slug** : `b1-vague1-bloc1-schema`
- **owner** : COORD-B1
- **ttl** : 24h
- **created** : 2027-01-01T05:43:56+01:00
- **status** : actif

## Mission

Définir le schéma Drizzle du Grand Livre Immuable : tables `comptes_comptables` et `ecritures_comptables` (append-only), enums, index, contraintes et relations nécessaires au ledger comptable.

## Périmètre (fichiers concernés)

- `src/db/schema-metier.ts` — ajout/modification des tables `comptes_comptables`, `ecritures_comptables` (+ enums, index, contraintes, relations, types exportés).
- `drizzle/*.sql` — migration additive générée via `npm run db:generate` (uniquement après validation du schéma ; ne jamais modifier une migration déjà appliquée).
- `drizzle/meta/*` — métadonnées Drizzle générées avec la migration.

## Contraintes

- Évolutions additives uniquement (pas de suppression de données/colonnes existantes).
- Nommage SQL en `snake_case`, mapping TS en `camelCase` explicite (convention MidasERP).
- 1 fichier = 1 agent max ; ce lock réserve le périmètre schéma pour le Bloc 1 / Vague 1.
