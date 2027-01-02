# ADR - Journal des décisions d'architecture

Ce dossier conserve les décisions structurantes de MIDAS ERP, une par fichier,
au format `NNNN-titre-court.md`.

## Format

- **Statut** : propose, accepte, remplace par NNNN, abandonne.
- **Contexte** : le problème et les contraintes du moment.
- **Décision** : ce qui est retenu.
- **Conséquences** : gains, coûts et limites acceptées.
- **Alternatives** : options écartées et raison.

Une décision acceptée ne se réécrit pas : elle est remplacée par une nouvelle
ADR qui la référence. Les décisions produit (D12 à D25) restent dans le
`README.md` et ne sont pas dupliquées ici.

## Index

- [0001 - Monolithe modulaire et couches par domaine](0001-monolithe-modulaire.md)
- [0002 - Deux déploiements, isolation par infrastructure](0002-deux-deploiements.md)
- [0003 - Multi-tenant hybride, réplicas et bus asynchrone](0003-multi-tenant-hybride.md)
- [0004 - Journal d'audit immuable et verrouillage optimiste](0004-audit-log-immuable.md)
