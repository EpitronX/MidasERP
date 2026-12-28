# Phase 1 – Prochaines actions atomiques

- **A2** : Vérifier que les scripts d’intégration (`scripts/*`) s’importent correctement et passent les tests unitaires.
- **A6** : Intégrer les scripts d’automatisation dans le pipeline CI (ex. `npm run ci`) sans toucher au code métier.
- **A9** : Implémenter le test de garde (guard test) pour s’assurer que les fonctions critiques ne rompent pas la logique existante.
- **A10** : Ajouter le hook CI (lint → test → build) dans le workflow GitHub Actions afin de bloquer les merges non conformes.
- **A15 / A4** : Appliquer les corrections ciblées sur les fichiers de configuration (ex. `.env.example`, `docker-compose*`) pour aligner les variables d’environnement.
- **A16** : Uniformiser la gestion des erreurs dans tous les modules (ex. utilisation du helper `supprimerParId` et des messages d’erreur standardisés).