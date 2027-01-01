# Lock — B1 Vague 1 Bloc 1 : API ledger

- **slug** : `b1-vague1-bloc1-api`
- **owner** : COORD-B1
- **ttl** : 24h
- **created** : 2027-01-01T05:43:56+01:00
- **status** : actif

## Mission

Exposer les routes API du Grand Livre Immuable : consultation des comptes comptables et des écritures, création contrôlée d'écritures, avec contrôle d'accès RBAC et validation zod.

## Périmètre (fichiers concernés)

- `src/app/api/comptabilite/comptes/route.ts` — endpoints comptes comptables (nom indicatif).
- `src/app/api/comptabilite/ecritures/route.ts` — endpoints écritures comptables (nom indicatif).
- `src/app/api/comptabilite/**/route.ts` — autres routes ledger nécessaires (détail, solde, export) selon conception retenue.
- `src/lib/validation.ts` — ajout des schémas zod ledger (corps de création/filtre).
- `src/lib/autorisation.ts` — ajout des entrées MATRICE pour `comptes_comptables` et `ecritures_comptables` (deny-by-default).

## Contraintes

- Chaque route commence par `const refus = verifierDroit(request, "<table>", "lecture" | "ecriture" | "suppression")` et retourne `refus` tel quel.
- Validation corps via `validerCorps(schema, await request.json())` → 400 `{ error }`.
- Erreurs JSON au format `{ error: string }` ; suppression via `supprimerParId` si applicable (mais écritures comptables = immuables, pas de suppression métier).
- Toute nouvelle table ajoutée explicitement dans la `MATRICE` (deny-by-default).
- 1 fichier = 1 agent max ; coordination requise si `validation.ts` / `autorisation.ts` sont aussi ciblés par un autre lock.
