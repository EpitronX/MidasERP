# ADR 0003 - Multi-tenant hybride, réplicas et bus asynchrone

- **Date** : 2026-12-27
- **Statut** : propose, implementation differee

## Contexte

Le document maître décrit trois évolutions d'infrastructure : un routage
multi-tenant hybride (base partagée puis bascule dynamique vers une base
PostgreSQL dédiée « Silo » pour les gros comptes), le support de réplicas de
lecture, et un bus d'événements interne adossé à NATS. L'existant repose sur
l'isolation par conteneur et base par client (ADR 0002) et ne dispose ni de
Redis applicatif, ni de NATS.

## Décision

- **Documenter maintenant, implémenter plus tard.** Aucun code de multi-tenant
  partagé, de routage Silo, de réplica ni de NATS n'est ajouté tant qu'un
  besoin client réel ne le justifie pas.
- Points d'extension prévus pour plus tard, sans code spéculatif aujourd'hui :
  - la résolution de connexion reste centralisée dans `src/db/index.ts` ;
    un futur résolveur par tenant pourra s'y brancher sans changer les
    appelants ;
  - les lectures de réplica éventuelles seront explicites et limitées aux
    écrans de consultation, jamais aux écritures ni aux contrôles d'accès ;
  - le bus, s'il est activé, exposera une interface avec une implémentation
    en processus par défaut (repli sans NATS) et devra préserver la règle de
    dégradation silencieuse des intégrations optionnelles.
- Un futur mode multi-tenant partagé devra faire l'objet d'une nouvelle ADR
  remplaçant celle-ci, avec plan de migration des bases clients existantes.

## Conséquences

- Pas de complexité ni de surface de risque supplémentaire pendant la Phase 1.
- La question reste tracée pour les revues d'architecture.
- Toute demande de fonctionnalité devra rester compatible avec l'hypothèse
  « un tenant par base » avant la nouvelle ADR.

## Alternatives

- Implémenter le routage hybride et NATS immédiatement : écarté, coût élevé,
  absence de scénario client et risque de régression sur un code déjà livré.
- Refuser définitivement le multi-tenant partagé : écarté, la décision reste
  réversible par une nouvelle ADR si le modèle économique le demande.
