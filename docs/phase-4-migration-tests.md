# Phase 4 — Migration & Tests

## Objectif
Préparer les données, exécuter les migrations, valider par les tests (unitaires + UAT) et la performance.

## Livrables attendus
- Nettoyage et mapping des données sources (clients, adhésions, événements, billets) ;
- Scripts de migration Drizzle additifs uniquement ;
- Tests unitaires Vitest existants maintenus (26 fichiers, ~154 tests) + nouveaux tests de phase ;
- Tests d'intégration bout-en-bout (scénarios end-to-end) ;
- Tests de performance sur données de production ;
- Tests de sécurité (RBAC, IDOR, clés API) ;
- PV de recette signé par les key users.

## Garde-fous
- 3 cycles de migration à blanc avant go-live ;
- Pas de suppression de données ;
- Migrations additives uniquement.

## Sortie de phase
Merge vers `main` + archivage de la branche `phase-4-migration-tests`.

---
Statut : À faire