# Lock — B1 Vague 1 Bloc 1 : Tests ledger

- **slug** : `b1-vague1-bloc1-tests`
- **owner** : COORD-B1
- **ttl** : 24h
- **created** : 2027-01-01T05:43:56+01:00
- **status** : actif

## Mission

Couvrir le Grand Livre Immuable par des tests unitaires Vitest : équilibre débit/crédit, immutabilité, validation des entrées, calculs de solde, cas d'erreur et cas limites.

## Périmètre (fichiers concernés)

- `src/lib/ledger.test.ts` — tests unitaires du service ledger (nom indicatif).
- `src/lib/comptabilite.test.ts` — alternative si le service est nommé ainsi.
- `src/lib/validation.test.ts` — extension des tests existants uniquement si des schémas ledger sont ajoutés (coordination avec lock API).
- `src/lib/autorisation.test.ts` — extension uniquement si la MATRICE est modifiée pour les tables comptables (coordination avec lock API).

## Contraintes

- Tests unitaires uniquement (`node` env), colocalisés `src/**/*.test.ts`, pas de jsdom/React/DB/HTTP réel.
- Logique testée via fonctions pures ; stubs d'env avec `vi.stubEnv` si nécessaire.
- Chaque nouveau test doit être tracké (couvert par la CI).
- Pattern : `npx vitest run <fichier> -t "nom du test"` pour exécution ciblée.
- 1 fichier = 1 agent max.
