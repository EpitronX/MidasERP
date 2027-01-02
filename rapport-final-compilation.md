# Rapport Final Compilé - Projet MIDAS ERP

*Compilation complète de toutes les informations disponibles avec questions consolidées et mises à jour*

## 📋 Résumé Exécutif

Ce rapport compile l'ensemble des informations relatives au projet MIDAS ERP, une plateforme SaaS Next.js/TypeScript/Drizzle/Postgres destinée à remplacer l'architecture Google Sheets/Apps Script actuelle. Le projet est en phase avancée de développement avec une architecture solide, des tests automatisés et une stratégie de déploiement par conteneur par client.

**Date de compilation :** 29 décembre 2026
**Rédigé par :** Subagent OpenCode (compilation)
**Sources :** Tous les rapports existants, README, fichiers de coordination et documentation du projet

---

## 🏗️ Présentation Complète du Projet

### Informations de Base
- **Repository :** `C:\projets\MidasERP`
- **Architecture :** Next.js + TypeScript + Drizzle ORM + PostgreSQL
- **Objectif :** Plateforme de gestion complète pour associations et PME
- **Statut actuel :** En développement actif, phase de coordination COORD1 critique

### Fonctionnalités principales (17 tables métier)
- Événements, Lieux, Artistes, Contacts, Billets, Paiements
- Mouvements financiers, Échéances, Financements, Adhérents
- Cotisations, Budget, Matériel, Échanges, Consentements
- Pages publiques, Utilisateurs, Questionnaires (Google Forms like)
- Chatter interne avec pièces jointes et mentions

### Infrastructure et Déploiement
- Conteneurs Docker isolés par client (même au palier gratuit)
- Base PostgreSQL dédiée par client
- CI/CD via GitHub Actions
- Observabilité avec GlitchTip (Sentry alternatif léger) + OpenReplay
- Traduction DeepL automatisée (vitrine publique et interface gestion)
- Sauvegardes chiffrées avec Age vers stockage S3

---

## ✅ Travaux Accomplis / Fonctionnel

### Systèmes Opérationnels
- CRUD complet pour les 17 tables métier
- Authentification et autorisation par rôle (admin, gestionnaire, mc, artiste)
- Tests unitaires : 73 tests Vitest couvrant les aspects critiques
- Tests Playwright de bout-en-bout
- Docker/compose avec healthchecks
- Interface utilisateur responsive
- Internationalisation de la vitrine via DeepL (nightly)
- Sauvegardes chiffrées quotidiennes avec Age vers S3

### Intégrations Réalisées
- HelloAsso, Google Calendar, OpenAgenda, JDS, Infolocale, COZE, Linktree
- 3/7 plateformes intégrées actuellement
- 9 lignes de diffusion par événement × plateforme

---

## ⚠️ Problèmes Ouverts et Blocages

### 1. SyntaxError Critique
- **Fichier :** `scripts/check-routes-zod.mjs`
- **Erreur :** `Unexpected identifier 'et'` (ligne 5)
- **Impact :** Validation des routes API non fonctionnelle
- **Urgence :** Correction immédiate nécessaire avant toute mise en production

### 2. Problèmes COORD1 P1 Critiques (Découverts le 2026-12-30)
- **P1-1 :** Route paiement sans validation Stripe réelle → risques financiers
- **P1-2 :** Route remboursement cosmétique (n'appelle pas Stripe)
- **T-015 :** Migration avec désynchronisation (33 fichiers SQL vs 32 entrées)
- **Doublon préfixe 0022 :** Dans les données migrées
- **Locks orphelins :** 2 fichiers non libérés (docs/lock-T-015.md depuis 2025-06-17, docs/lock-t015-migration-donnees.md)

### 3. Données et Migration
- Données actuellement sur Google Sheets (simulées seulement)
- Aucune donnée personnelle réelle utilisée pendant le développement
- Migration vers PostgreSQL planifiée mais non terminée

### 4. Déploiement en Attente
- VPS Oracle Cloud Always Free commandé, en attente de capacité
- Clés API Brevo et Stripe non fournies pour tests réels
- Clé privée Age pour déchiffrement sauvegardes non générée/storée

---

## 🔴 Éléments Critiques À Valider Avant Production

### Clés API Nécessaires
- Clé Brevo (300/jour gratuit) pour les envois d'emails
- Clé Stripe pour les renouvellements vitrine (5€/mois)
- Clé privée Age pour le déchiffrement des sauvegardes
- DSN GlitchTip pour l'observabilité en production

### Sécurité et Conformité
- RGPD : Configuration Sentry conforme (pas d'IP/cookies)
- Révocation des jetons API (actuellement valides 1h après révocation)
- Expiration des pages publiques au palier gratuit (365 jours)

---

## ❓ QUESTIONS CONSOLIDÉES ET DÉCISIONS REQUISES

### 1. INFRASTRUCTURE ET DÉPLOIEMENT
- [ ] **Hébergeur VPS :** Choisir entre Hetzner (€3.5/mois), OVH (€5/mois) ou Oracle Cloud (gratuit mais en attente)
  *Critère :* Fiabilité, performance, support technique, coût à long terme
- [ ] **Migration données :** Stratégie exacte pour migrer de Google Sheets à PostgreSQL sans interruption
  *Options :* Migration par lots, double écriture, fenêtre de maintenance
- [ ] **Basculement automatique :** Ajouter un compteur partagé (Redis/Postgres) pour le limitateur de tentatives multi-instance ?
  *Contexte :* Actuellement en mémoire, problème en multi-instance
- [ ] **DNS et SSL :** Tous les domaines clients réservés ? Certificats TLS automatiques via Traefik opérationnels ?
- [ ] **Monitoring :** GlitchTip accessible depuis tous les conteneurs clients ?

### 2. INTÉGRATIONS TIERS (BLOQUANT POUR PRODUCTION)
- [ ] **Brevo :** Qui fournit la clé API réelle ? Date de livraison ?
- [ ] **Stripe :** Clé de production configurée avant lancement ? Processus d'obtention ?
- [ ] **Age chiffrement :** Clé publique générée ? Clé privée stockée dans coffre-fort de l'association ?
- [ ] **Validation CI :** Ajouter une étape CI pour vérifier la présence des clés de chiffrement avant déploiement ?

### 3. INTERNATIONALISATION
- [ ] **Langues par défaut :** Quelles langues activer systématiquement (en dehors de la config client) ?
- [ ] **Interface admin :** Ajouter une interface pour gérer les traductions manuellement ou rester sur l'automatisation DeepL ?
- [ ] **Noms propres :** Comment gérer les noms d'artistes qui ne doivent PAS être traduits ?

### 4. TARIFICATION ET LIMITES
- [ ] **Seuil exact :** À quel montant exact une association passe-t-elle en tarification PME (~81 000€/an) ?
  *Impact :* Changement de modèle de tarification et de limites
- [ ] **Alertes proactives :** Envoyer des alertes avant d'atteindre le plafond de 150 contacts email (palier Essentiel) ?
- [ ] **Pages publiques :** Ajouter des alertes J-30/J-21/J-14/J-7 pour les renouvellements ?
- [ ] **Upgrade/downgrade automatique :** Basé sur la consommation réelle ?

### 5. SÉCURITÉ ET CONFORMITÉ
- [ ] **Révocation API :** Ajouter un mécanisme de révocation immédiate des jetons API publics ?
- [ ] **Expiration pages :** Gérer l'expiration des pages publiques au palier gratuit (365 jours actuellement) ?
- [ ] **Audit sécurité :** Audit de sécurité prévu avant la mise en production ?
- [ ] **RGPD anonymisation :** La fonctionnalité d'anonymisation est-elle conforme au droit à l'effacement (article 17) ?

### 6. TECHNIQUE ET PERFORMANCE
- [ ] **WebSocket :** Ajouter un système de notifications en temps réel pour le chatter ?
- [ ] **Search :** Comment implémenter la recherche full-text sur les événements et contacts ?
- [ ] **PDF :** Bibliothèque pour la génération de PDF des factures et attestations ?
- [ ] **Pagination :** À partir de quel volume de données ajouter la pagination sur les listes ?
- [ ] **Cache :** Ajouter un cache Redis pour les données fréquemment lues ?

### 7. COORDINATION ET PROCESSUS (Nouveaux - 2026-12-30)
- [ ] **Responsable SyntaxError :** Qui corrige le script `check-routes-zod.mjs` ? (Deadline : avant prochaine mise en prod)
- [ ] **Priorité corrections P1 :** Ordre : (1) Paiement P1-1, (2) Remboursement P1-2, (3) try/catch modules route, (4) Résoudre écart migration
- [ ] **Doublon 0022 :** Choisir approche : (A) Régénérer snapshot, (B) Retirer doublon + ajuster journal, (C) Nouvelle migration
- [ ] **Rollback migration :** Comment gérer l'absence de rollback natif pour les migrations Drizzle additives ?
- [ ] **GO COORD1 :** Ajouter une étape explicite de "GO COORD1" pour valider le passage EN_COURS → FAIT ?
- [ ] **Attribution tâches :** Quel coordinateur doit être propriétaire de T-015 ? (Options dans rapport)
- [ ] **Nettoyage locks :** Ajouter un script automatisé pour détecter et nettoyer les locks orphelins avant toute migration ?

### 8. COMMERCIAL ET BUSINESS
- [ ] **Onboarding :** Processus d'onboarding pour les premiers clients défini ?
- [ ] **SLA :** Accords de niveau de service définis pour les clients payants ?
- [ ] **Formation :** Les utilisateurs finaux auront-ils besoin de formation ? Quel format ?
- [ ] **Support :** Quel niveau de support technique est attendu pour les premiers clients ?

### 9. DONNÉES ET MIGRATION
- [ ] **Date cible :** Date cible pour la migration complète des données réelles ?
- [ ] **Validation :** Processus de validation des données migrées défini avant mise en production ?
- [ ] **Rollback plan :** Plan de retour en arrière en cas de problème lors de la migration ?

### 10. QUESTIONS COORDINATION SUPPLÉMENTAIRES
- [ ] **Attribution T-015 :** Quel coordinateur doit être officiellement attribué comme propriétaire de T-015 ?
- [ ] **Gestion locks orphelins :** Comment gérer les deux locks orphelins existants (supprimer l'ancien, ajouter procédure de nettoyage) ?
- [ ] **Restauration traçabilité :** Comment rétablir la traçabilité des audits 1-2 supprimés le 2026-12-30 ?
- [ ] **Schéma de nommage :** Quelle convention adopter pour les futurs fichiers de documentation : docs/coord-* uniquement ?

---

## 🎯 PROCHAINES ÉTAPES IMMÉDIATES (Priorité)

1. **Correction SyntaxError :** Résoudre le problème dans `check-routes-zod.mjs` et relancer la validation des routes
2. **Obtention Clés API :** Brevo et Stripe pour tests en environnement développement
3. **Configuration Age :** Générer clé publique, stocker clé privée dans coffre-fort
4. **Choix Hébergeur :** Décider du fournisseur VPS pour la production
5. **Migration Données :** Planifier et exécuter la migration pilote
6. **Nettoyage COORD1 :** Résoudre les incohérences état tâches et attribution officielle

---

## 📞 SUIVI ET RESPONSABILITÉS

- **Problème bloquant :** SyntaxError dans la validation des routes API
- **Action immédiate :** Correction du script et relancement de la validation
- **Responsable :** Développeur principal à assigner
- **Deadline :** Avant la prochaine mise en production

---

*Fichier compilé à partir de tous les rapports existants, documentation et fichiers de coordination du projet MIDAS ERP*
*Compilation réalisée dans le cadre de la session subagent pour synthèse complète des informations du projet*