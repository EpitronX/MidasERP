# Lock — B1 Vague 1 Bloc 1 : Intégration flux existants

- **slug** : `b1-vague1-bloc1-integration`
- **owner** : COORD-B1
- **ttl** : 24h
- **created** : 2027-01-01T05:43:56+01:00
- **status** : actif

## Mission

Intégrer le Grand Livre Immuable aux flux métier existants afin que les opérations financières/stock pertinentes génèrent des écritures comptables traçables : paiements, cotisations, dons, mouvements.

## Périmètre (fichiers concernés)

- `src/app/api/paiements/route.ts` — point d'intégration ledger sur création/mise à jour de paiements.
- `src/app/api/cotisations/route.ts` — point d'intégration ledger sur cotisations.
- `src/app/api/dons/route.ts` — point d'intégration ledger sur dons.
- `src/app/api/mouvements/route.ts` — point d'intégration ledger sur mouvements (selon règle métier retenue).
- `src/lib/ledger.ts` (ou service retenu) — consommation uniquement (appel), pas de refonte du service (réservé au lock `b1-vague1-bloc1-service`).

## Contraintes

- Ne pas casser le comportement existant des flux (dégradation sûre si ledger indisponible/non configuré selon décision d'architecture).
- Respecter les contrôles RBAC existants (`verifierDroit` en tête de route).
- Pas de modification de schéma DB (réservé au lock `b1-vague1-bloc1-schema`).
- Coordination explicite requise : ce lock touche des routes potentiellement partagées ; vérifier absence de conflit avec autres vagues/agents avant édition.
- 1 fichier = 1 agent max.
