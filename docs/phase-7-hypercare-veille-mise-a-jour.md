# Phase 7 — Post Go-Live / Veille & Mise à jour

## Objectif
Assurer le support quotidien, la stabilisation, la veille de sécurité et les mises à jour de MidasERP en production.

## Livrables attendus
- Support quotidien les 2 premières semaines, puis suivi hebdomadaire ;
- Journal des incidents et processus de triage par impact métier ;
- KPIs de stabilité (commandes, factures, stocks, envois emails) ;
- Veille sécurité : dépendances, CVE, npm audit --audit-level=high ;
- Processus de mise à jour : releases versionnées, migrations additives, rollback par tag ;
- Mises à jour de la documentation utilisateur et technique ;
- Comité ERP mensuel (risques, décisions, livrables, adoption) ;
- Formations de rattrapage et supports mis à jour.

## Garde-fous
- Pas de migration destructive ;
- QA avant toute mise en production (lint → test → tsc → build) ;
- Dégradation silencieuse des intégrations optionnelles.

## Sortie de phase
ERP MidasERP totalement terminé, édité, documenté, livré, en place, sous veille, avec formation et processus de mise à jour opérationnels. Règle d'arrêt atteinte.

---
Statut : À faire