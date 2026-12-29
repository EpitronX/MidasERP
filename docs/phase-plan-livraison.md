# Plan de livraison MidasERP — Phases et gestion des branches

## Règle d'arrêt
Le projet s'arrête uniquement lorsque :
- L'ERP MidasERP est totalement terminé et totalement édité ;
- Tous les aspects connexes sont prévus et construits : documentation, livraison, mise en place, veille, formation, mise à jour ;
- Chaque phase a fait l'objet d'un merge vers `main` et de l'archivage de sa branche de travail.

## Méthodologie par phases
Chaque phase se termine par :
1. Un merge de la branche de travail vers `main` ;
2. L'archivage de la branche de travail (suppression locale + tag de jalon) ;
3. Une mise à jour de ce fichier avec le statut de la phase.

## Phases

| Phase | Nom | Statut | Branche | Merge main | Archivage |
|-------|-----|--------|---------|------------|-----------|
| 1 | Audit & Sécurité P1 | TERMINÉE | audit/phase1-2026-12-28 | À faire | À faire |
| 2 | Conception & Design | À faire | À créer | À faire | À faire |
| 3 | Build & Configuration | À faire | À créer | À faire | À faire |
| 4 | Migration & Tests | À faire | À créer | À faire | À faire |
| 5 | Formation & Préparation Go-Live | À faire | À créer | À faire | À faire |
| 6 | Go-Live & Déploiement | À faire | À créer | À faire | À faire |
| 7 | Post Go-Live / Veille & Mise à jour | À faire | À créer | À faire | À faire |

## Aspects connexes couverts
- **Documentation** : specs fonctionnelles, specs techniques, guides utilisateur, runbooks, docs API publique ;
- **Livraison** : builds Docker, images versionnées, tags de release, notes de version ;
- **Mise en place** : Docker Compose, variables d'environnement, secrets, registres, conteneurs clients dédiés ;
- **Veille** : monitoring, health checks, alertes, surveillance sécurité, veille dépendances ;
- **Formation** : supports utilisateur, guides rapide, super-utilisateurs, sandbox ;
- **Mise à jour** : processus de release, rollback, migrations additives, compatibilité ascendante.

## Règles Git
- Une branche de travail par phase, nommée `phase-N-<nom>` ;
- Merge vers `main` uniquement à la fin de chaque phase, après QA verte ;
- Pas de force push sur `main` ;
- Archivage de la branche de travail après merge (tag + suppression locale).

---
Dernière mise à jour : 2026-12-29