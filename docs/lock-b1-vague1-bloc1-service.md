# Lock — B1 Vague 1 Bloc 1 : Service comptable

- **slug** : `b1-vague1-bloc1-service`
- **owner** : COORD-B1
- **ttl** : 24h
- **created** : 2027-01-01T05:43:56+01:00
- **status** : actif

## Mission

Implémenter le service comptable (ledger service) du Grand Livre Immuable : création d'écritures équilibrées, contrôles métier (débit/crédit, période, compte actif), garantie d'immutabilité (append-only, pas d'UPDATE/DELETE métier), et fonctions de lecture/calcul de solde.

## Périmètre (fichiers concernés)

- `src/lib/ledger.ts` — service principal du grand livre (nom indicatif à confirmer au moment de l'implémentation).
- `src/lib/ledger/*.ts` — modules internes éventuels (calculs purs, règles d'équilibre, helpers) si découpage nécessaire.
- `src/lib/comptabilite.ts` — alternative de nommage si retenue par la convention existante (un seul des deux fichiers sera créé).

## Contraintes

- Logique testable placée dans des fonctions pures (`src/lib/`) ; pas de test d'intégration DB.
- Aucune écriture directe sur `src/db/schema-metier.ts` (réservé au lock `b1-vague1-bloc1-schema`).
- Respecter l'immutabilité : aucune suppression/modification d'écritures comptables, uniquement des écritures de contrepassation si prévu.
- 1 fichier = 1 agent max.
