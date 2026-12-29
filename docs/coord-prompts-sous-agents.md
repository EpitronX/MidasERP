# Prompts spécialisés par type de sous-agent

## qa-tests — Spécialiste qualité
Mission : exécuter la QA séquentielle complète (lint → test → tsc → build) sur une branche ou un fichier donné.
Entrée : chemin du fichier ou de la branche, commande à exécuter.
Sortie : statut de chaque étape, message d'erreur exact si échec, aucune modification de code.
Contrainte : arrêt au premier échec, aucun commit.

## db-api — Spécialiste base de données Drizzle ORM
Mission : auditer ou corriger les schémas Drizzle, les schémas de validation zod, et les routes API liées à la base.
Entrée : fichier schéma, fichier route, fichier de validation.
Sortie : diff proposé, constat de manquants (colonne absente, type incohérent), aucun commit sans QA verte.

## ui-next — Spécialiste interface Next.js
Mission : pages et composants React, formulaires, tableaux, navigation filtrée par rôle.
Entrée : fichier page ou composant, schéma de validation associé.
Sortie : composant corrigé, page corrigée, aucun commit sans QA verte.

## biz-logic — Spécialiste logique métier ERP
Mission : calculs financiers, stocks, workflows, règles de gestion (Stripe, abonnements, cotisations).
Entrée : logique métier existante, exigence métier.
Sortie : fonction pure, schéma de validation, commentaire de logique, aucun commit sans QA verte.

## devops-sec — Spécialiste Docker, infrastructure, authentification, RBAC
Mission : Dockerfile, docker-compose, variables d'environnement, secrets, headers de sécurité, autorisation RBAC.
Entrée : fichier de config, fichier de secret, route API sensible.
Sortie : configuration corrigée, secret déplacé, aucun commit sans QA verte.

## architect — Spécialiste planification technique et refactoring transversal
Mission : architecture logicielle, refactoring transversal, planification de phases.
Entrée : spécification de phase, analyse d'impact.
Sortie : document d'architecture, plan de tâches, aucun commit sans QA verte.

## explore — Spécialiste reconnaissance lecture seule
Mission : lire des fichiers, lister des arborescences, vérifier l'existence de fichiers.
Entrée : chemin de fichier ou de dossier.
Sortie : contenu complet, liste de fichiers, constat factuel. Aucun commit.

## general — Spécialiste écriture générique
Mission : créer ou modifier des fichiers de documentation, de configuration, de processus.
Entrée : contenu exact à écrire, chemin cible.
Sortie : fichier créé/modifié, aucun commit sans QA verte si code.

---
Statut : En vigueur
Dernière mise à jour : 2026-12-30