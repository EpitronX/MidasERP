# Rapport Final Compilé - Projet MIDAS ERP

## 📋 Résumé Exécutif

Ce rapport compile l'ensemble des informations relatives au projet MIDAS ERP, une plateforme SaaS Next.js/TypeScript/Drizzle/Postgres destinée à remplacer l'architecture Google Sheets/Apps Script actuelle. Le projet est en phase avancée de développement avec une architecture solide, des tests automatisés et une stratégie de déploiement par conteneur par client.

**Date du rapport :** 30 décembre 2026
**Rédigé par :** Subagent OpenCode (compilation des rapports existants)

---

## 📊 État Global du Projet

### ✅ Réalisations Accomplies
- Architecture Next.js + TypeScript + Drizzle ORM + PostgreSQL fonctionnelle
- 17 tables métier implémentées (Événements, Lieux, Artistes, Contacts, Billets, Paiements, etc.)
- CRUD complet, authentification RBAC, tests unitaires (73 tests Vitest) et tests Playwright de bout en bout
- Infrastructure Docker/compose avec healthchecks, CI/CD via GitHub Actions
- Observabilité avec GlitchTip (alternative Sentry), traduction DeepL automatisée
- Sauvegardes chiffrées quotidiennes vers S3 avec Age encryption

### ⚠️ Problèmes Ouverts et Blocages
1. **SyntaxError dans `check-routes-zod.mjs`** - Validation API non fonctionnelle (ligne 5)
2. **Migration données** - Données Google Sheets simulées, migration réelle nécessaire
3. **Déploiement production** - VPS Oracle Cloud en attente, clés API manquantes
4. **Désynchronisation migrations** - 33 fichiers SQL vs 32 entrées journal
5. **Locks orphelins** - 2 fichiers non libérés depuis 2025-06-17

### 🔴 Critique Avant Production
- Clés API Brevo (300/jour gratuit) et Stripe (5€/mois) non configurées
- Clé privée Age pour déchiffrement sauvegardes à générer et stocker
- DSN GlitchTip pour observabilité en production

---

## 🔍 Analyses Techniques Récentes

### Audit Route API `modules/[slug]`
- ✅ RBAC conforme : seul rôle administrateur peut accéder
- ✅ Pas de fuite données utilisateur (emails, noms)
- ⚠️ Absence validation paramètres (zod)
- ⚠️ Pas de try/catch autour requête DB
- ⚠️ Champ `auteurId` exposé (liaison possible vers données auteur)

### Système de Traduction DeepL
- Fichiers : `traduire-vitrine.ts`, `traduire-interface.ts`
- Variables d'environnement : `DEEPL_API_KEY`, langues cibles configurées
- Traduction nocturne automatisée des pages publiques et interface gestion

### Sauvegardes Chiffrées
- Script `sauvegarde-chiffree.sh` via service Docker `sauvegarde`
- Volume `documents_data` (GED) et `chatter_data` (pièces jointes)
- Clé publique Age requise (`SAUVEGARDE_AGE_CLE_PUBLIQUE`)

---

## ❓ Questions Nécessaires et Décisions Attendues

### 1. Infrastructure et Déploiement
- **Hébergeur VPS :** Choisir entre Hetzner, OVH ou Oracle Cloud pour la production ? (critères: coût, performance, support)
- **Migration données :** Stratégie exacte pour migrer de Google Sheets à PostgreSQL sans interruption de service ? (étapes, rollback, validation)
- **Basculement automatique :** Ajouter un compteur partagé Redis/Postgres pour le limitateur de tentatives entre instances ?
- **Configuration production :** Quand et comment basculer de simulé à réel pour les données ?

### 2. Intégrations Tiers (Bloquant pour production)
- **Brevo :** Qui fournit la clé API pour les 300 envois/jour gratuits ? (responsable, deadline)
- **Stripe :** Clé API nécessaire pour les renouvellements vitrine - obtenir avant déploiement
- **Age chiffrement :** Générer clé publique, stocker clé privée dans coffre-fort de l'association avant premier backup
- **GlitchTip :** DSN Sentry à configurer pour l'observabilité - valeur exacte nécessaire
- **Validation CI :** Ajouter étape dans pipeline pour vérifier présence clés de chiffrement avant déploiement ?

### 3. Internationalisation et Traduction
- **Langues par défaut :** Quelles langues activer systématiquement en dehors de la configuration client ? (français, anglais, autres)
- **Interface admin :** Ajouter une interface pour gérer les traductions manuellement ou rester sur automatisation DeepL ?
- **Noms propres :** Comment gérer les noms d'artistes qui ne doivent pas être traduits dans la vitrine ?
- **Performance :** Impact de la traduction sur les performances - ajouter cache Redis pour les traductions fréquentes ?

### 4. Tarification et Gestion Clients
- **Seuil exact :** À quel montant exact une association passe-t-elle en tarification PME (~81 000€/an) ? (calcul précis, arrondi)
- **Alertes contacts :** Envoyer des alertes proactives avant d'atteindre le plafond de 150 contacts email ? (J-7, J-3)
- **Renouvellements :** Ajouter des alertes J-30/J-21/J-14/J-7 pour les renouvellements pages publiques ?
- **Upgrade/downgrade :** Mécanisme automatique basé sur consommation réelle ?

### 5. Sécurité et Conformité RGPD
- **Révocation API :** Ajouter un mécanisme de révocation immédiate des jetons API publics (actuellement valides 1h après révocation) ?
- **Expiration pages :** Gérer l'expiration des pages publiques au palier gratuit (365 jours actuellement) - envoyer des rappels ?
- **Données exposées :** Le champ `auteurId` doit-il être masqué ou uniquement accessible administrateur ?
- **Audit :** Restaurer la traçabilité des audits 1-2 supprimés des fichiers docs/

### 6. Coordination et Process
- **Responsable SyntaxError :** Assigner clairement qui corrige `check-routes-zod.mjs` (deadline avant prochaine mise en prod)
- **Validation technique :** Contrôles supplémentaires nécessaires avant production (base de test, données réelles)
- **Documentation :** Mettre à jour le README avec toutes les décisions prises pendant ce chantier
- **Locks orphelins :** Automatiser le nettoyage avant migrations de production

### 7. Technique et Architecture
- **WebSocket :** Ajouter un système de notifications en temps réel pour le chatter ?
- **Search :** Comment implémenter la recherche full-text sur les événements et contacts ? (performance, index)
- **PDF :** Choisir une bibliothèque pour générer des PDF de factures et attestations ?
- **Pagination :** À partir de quel volume ajouter la pagination sur les listes ?
- **Source maps :** Configurer l'upload vers GlitchTip en production pour meilleur debugging

---

## 🎯 Prochaines Étapes Immédiates

1. **Correction urgente :** Résoudre le SyntaxError dans `check-routes-zod.mjs` (blocant pour validation API)
2. **Obtention clés :** Brevo et Stripe API keys pour tests en environnement développement
3. **Configuration :** Générer et stocker clé privée Age dans coffre-fort
4. **Choix infrastructure :** Décider hébergeur VPS et configurer DSN GlitchTip
5. **Migration :** Planifier migration données avec procédure rollback complète
6. **Validation :** Exécuter une sauvegarde chiffrée complète avec vraie clé Age

## 📞 Responsabilités et Deadlines

| Action | Responsable | Deadline | Statut |
|----|-------|---------|---------|
| Corriger SyntaxError | Développeur principal | Avant prochaine mise en prod | ⚠️ En attente |
| Obtenir clés Brevo | Responsable projet | Immédiat | ❌ Manquant |
| Obtenir clé Stripe | Responsable financier | Immédiat | ❌ Manquant |
| Générer clé Age | Administrateur sécurité | Immédiat | ❌ Manquant |
| Choisir hébergeur | Responsable infrastructure | 2026-12-31 | ❓ À décider |
| Migrer données | Équipe technique | 2027-01-15 | 📅 Planifié |

---

*Tous les rapports sources compilés : `rapport-final.md`, `rapport-coordination-final.md`, `questions-suivi.md`, `rapport-analyse-route-modules.md`, `rapport-etat-final-coordination.md`.*
*Fichier généré automatiquement par subagent OpenCode le 2026-12-30.*
