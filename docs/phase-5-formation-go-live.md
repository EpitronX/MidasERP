# Phase 5 — Formation & Préparation Go-Live

## Objectif
Former les utilisateurs, préparer l'environnement de formation (sandbox), produire les supports, et valider la readiness au go-live.

## Livrables attendus
- Supports de formation par rôle (administrateur, gestionnaire, mc, artiste, pilotage, éditeur) ;
- Guides de référence rapide (fiches tâches principales par rôle) ;
- Environnement sandbox accessible pour pratique utilisateur ;
- Super-utilisateurs formés et capables de soutenir leurs équipes ;
- Plan de cutover (chronologie heure par heure, rôles nommés) ;
- Plan de rollback documenté et testé ;
- Checklist go/no-go (UAT signé, données réconciliées, utilisateurs formés, intégrations testées) ;
- Environnement de production préparé (Docker, variables d'environnement, secrets).

## Garde-fous
- Formation par population, sur données réelles, proche de la bascule ;
- Gel des évolutions pendant la stabilisation ;
- Support renforcé les 2 premières semaines.

## Sortie de phase
Merge vers `main` + archivage de la branche `phase-5-formation-go-live`.

---
Statut : À faire