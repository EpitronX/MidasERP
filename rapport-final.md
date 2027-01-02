# Rapport Final - Projet MIDAS ERP

## 📋 Résumé Exécutif

Ce rapport compile l'ensemble des informations relatives au projet MIDAS ERP, une plateforme SaaS Next.js/TypeScript/Drizzle/Postgres destinée à remplacer l'architecture Google Sheets/Apps Script actuelle. Le projet est en phase avancée de développement avec une architecture solide, des tests automatisés et une stratégie de déploiement par conteneur par client.

**Date du rapport :** 27 décembre 2026
n**Rédigé par :** Subagent OpenCode

---

## 🏗️  Présentation du Projet

**Repository :** `C:\projets\MidasERP`
**Architecture :** Next.js + TypeScript + Drizzle ORM + PostgreSQL
**Objectif :** Plateforme de gestion complète pour associations et PME (clients, abonnements, billetterie, paiements, etc.)

### Fonctionnalités principales (17 tables métier) :
- Événements, Lieux, Artistes, Contacts, Billets, Paiements
- Mouvements financiers, Échéances, Financements, Adhérents
- Cotisations, Budget, Matériel, Échanges, Consentements
- Pages publiques, Utilisateurs, Questionnaires (Google Forms like)

### Infrastructure :
- Conteneurs Docker isolés par client (même au palier gratuit)
- Base PostgreSQL dédiée par client
- CI/CD via GitHub Actions
- Observabilité avec GlitchTip (Sentry alternatif léger)
- Traduction DeepL automatisée (vitrine publique et interface gestion)

---

## 🔧  Travaux Récents Accomplis

### 1. Système de Traduction DeepL
- **Fichiers ajoutés :** `traduire-vitrine.ts`, `traduire-interface.ts`
- **Fonctionnement :** Traduction nocturne automatisée des pages publiques et de l'interface gestion
- **Configuration :** Variables d'environnement `DEEPL_API_KEY`, langues cibles (`VITRINE_LANGUES_CIBLES`, `INTERFACE_LANGUES_CIBLES`)
- **Impact :** Internationalisation complète sans intervention manuelle

### 2. Relances Prospection Automatisées
- **Script :** `verifier-relances-prospection.ts`
- **Fonction :** Relance automatique des emails de prospection dus
- **Gestion des erreurs :** Bascule en "relance_bloquee" pour les canaux non automatisables
- **Intégration :** Planifié via infrastructure (cron Docker)

### 3. Validation des Routes API
- **Amélioration :** Ajout de validation `zod` pour toutes les routes API (`/api/**/route.ts`)
- **Travail en cours :** Script `check-routes-zod.mjs` pour détecter les routes non conformes
- **Erreur récente :** SyntaxError dans le script (ligne 5) - nécessite correction de syntaxe TypeScript

### 4. Sauvegardes Chiffrées
- **Script :** `sauvegarde-chiffree.sh` (service Docker `sauvegarde`)
- **Fonction :** Sauvegarde quotidienne chiffrée avec Age, envoyée vers stockage S3
- **Volume ajoutés :** `documents_data` (GED) et `chatter_data` (pièces jointes)
- **Configuration :** Clé publique Age nécessaire (`SAUVEGARDE_AGE_CLE_PUBLIQUE`)

---

## 📊  État Actuel et Problèmes Ouverts

### ✅ Terminé / Fonctionnel
- CRUD complet pour les 17 tables métier
- Authentification et autorisation par rôle
- Tests unitaires (73 tests Vitest)
- Tests Playwright de bout en-bout
- Docker/compose avec healthchecks
- Interface utilisateur responsive

### ⚠️  En Cours / Blocage
1. **SyntaxError dans `check-routes-zod.mjs`**
   - Message : `SyntaxError: Unexpected identifier 'et'` (ligne 5)
   - Impact : Validation des routes API non fonctionnelle
   - Action nécessaire : Corriger la syntaxe TypeScript

2. **Migration des données réelles**
   - Données actuellement sur Google Sheets (simulées seulement)
   - Aucune donnée personnelle réelle utilisée pendant le développement
   - Plan : Exporter et migrer vers PostgreSQL

3. **Déploiement en production**
   - VPS Oracle Cloud Always Free commandé, en attente de capacité
   - Clés API Brevo et Stripe non fournies pour tests réels
   - Besoin de configuration réelle pour paiement et email

### 🔴  Critique / À Valider Avant Production
- Clés API Brevo (300/jour gratuit) non configurées
- Clé Stripe pour renouvellement vitrine (5€/mois)
- Clé privée Age pour déchiffrement sauvegardes
- DSN Sentry/GlitchTip pour observabilité

---

## ❓  Questions Nécessaires et Décisions Attendues

### 1. Architecture et Déploiement
- **Question :** Quel hébergeur choisir pour le VPS de production (Hetzner vs OVH vs Oracle) ?
- **Question :** Comment gérer la migration des données Google Sheets vers PostgreSQL sans interruption de service ?
- **Question :** Faut-il ajouter un mécanisme de basculement automatique entre instances pour le limitateur de tentatives ?

### 2. Intégrations Tiers
- **Question :** Qui fournit les clés API Brevo et Stripe pour les tests en environnement de développement ?
- **Question :** Une clé privée Age sera-t-elle générée et stockée dans le coffre-fort de l'association avant le premier backup chiffré ?
- **Question :** Faut-il ajouter une étape de validation dans le pipeline CI pour vérifier la présence des clés de chiffrement avant déploiement ?

### 3. Internationalisation et Traduction
- **Question :** Quelles langues cibles doivent être activées par défaut (en dehors de la configuration client) ?
- **Question :** Faut-il ajouter une interface d'administration pour gérer les traductions manuellement, ou rester sur l'automatisation DeepL ?
- **Question :** Comment gérer les noms propres d'artistes dans la vitrine traduite (actuellement non traduits) ?

### 4. Sécurité et Conformité
- **Question :** Le SDK Sentry doit-il être configuré pour ne pas envoyer d'IP ou de cookies (RGPD) ? Configuration actuelle déjà conforme
- **Question :** Faut-il ajouter un mécanisme de révocation immédiate des jetons API publics (actuellement valides jusqu'à 1h après révocation) ?
- **Question :** Comment gérer l'expiration des pages publiques au palier gratuit (365 jours actuellement) ?

### 5. Gestion des Clients et Tarification
- **Question :** Quel seuil exact déclenche le passage d'une tarification association à PME (~81 000€/an de recettes) ?
- **Question :** Faut-il ajouter un mécanisme d'upgrade/downgrade automatique basé sur la consommation réelle ?
- **Question :** Comment gérer la limite de contacts email pour le palier Essentiel (150 max) - faut-il envoyer des alertes proactives ?

---

## 🎯  Prochaines Étapes Recommandées

1. **Correction immédiate :** Résoudre le SyntaxError dans `check-routes-zod.mjs`
2. **Configuration :** Obtenir les clés API Brevo et Stripe pour tests réels
3. **Infrastructure :** Finaliser le choix et la configuration du VPS de production
4. **Données :** Planifier la migration des données Google Sheets (avec procédure de rollback)
5. **Tests :** Exécuter une sauvegarde chiffrée complète avec une vraie clé Age
6. **Documentation :** Mettre à jour le README avec les décisions prises pendant ce chantier

---

## 📞  Communication et Suivi

- **Problème bloquant :** SyntaxError dans la validation des routes API
- **Action immédiate :** Corriger le script et relancer la validation
- **Responsable :** Développeur principal (à assigner)
- **Deadline :** Avant la prochaine mise en production

*Fin du rapport*
