# Rapport d'État du Projet MIDAS ERP

**Généré le :** 2026-12-20
**Session :** OpenCode Subagent

## 📋 Contexte du Projet

**État coordonné au 2026-12-30 (mise à jour) :** Le projet MIDAS ERP est actuellement en phase critique de coordination COORD1 avec :
- <co>14+ coordinateurs ayant livré des audits P1/P2/P3 (vagues 1-23)</co: 2:[0],4:[0]>
- <co>1 coordinateur actif (coord-20261230-004111-3ouu) ayant terminé 3 audits P1</co: 2:[0],4:[0]>
- <co>9 coordinateurs inactifs en attente d'ACK COORD1</co: 2:[0],4:[0]>
- <co>Tâches T-015..T-018 apparues ; seul T-015 marqué EN_COURS (owner libre)</co: 2:[0],4:[0]>
- <co>Plusieurs P1 critiques non résolus bloquant la mise en production</co: 2:[0],4:[0]>
- <co>Perte de traçabilité des audits 1-2 suite à la suppression des fichiers docs/ le 2026-12-30 01:31</co: 2:[0],4:[0]>
- <co>Migration T-015 en pré-analyse avec désynchronisation (33 fichiers SQL vs 32 entrées)</co: 2:[0],4:[0]>
- **Repository :** `projets/MidasERP` - Plateforme ERP pour gestion d'événements et association
- **Stack technique :** Next.js (TypeScript) + Drizzle ORM + PostgreSQL
- **Statut :** En développement actif, déploiement en cours

---

## 🔧 État actuel de l'application

### ✅ Fonctionnalités implémentées
- **Registre central :** 17 tables métier (Clients, Abonnements, Événements, Billets, Paiements, etc.)
- **CRUD complet :** API + interface utilisateur pour toutes les tables
- **Authentification :** Sessions, rôles (admin, gestionnaire, mc, artiste)
- **Autorisation :** Middleware RBAC + vérification Zod des entrées
- **Infrastructure :** Docker/compose, CI/CD, tests unitaires (73 tests Vitest)
- **Observabilité :** Sentry (GlitchTip auto-hébergé) + OpenReplay
- **Internationalisation :** Vitrine traduite via DeepL (nightly)
- **Sauvegardes :** Chiffrées avec age, envoyées vers S3 compatible

### 📊 Indicateurs de diffusion
- **Plateformes :** HelloAsso, Google Calendar, OpenAgenda, JDS, Infolocale, COZE, Linktree
- **Avancement actuel :** 3/7 plateformes intégrées
- **Données :** 9 lignes de diffusion par événement × plateforme

### 🎯 Modules clés opérationnels

*État des lieux coordonné au 2026-12-30 :*
- **Statut global COORD1 :** <co>14+ coordinateurs ont livré des audits</co: 2:[0],4:[0]> ; <co>1 coordinateur actif (coord-20261230-004111-3ouu)</co: 2:[0],4:[0]> ; <co>9 inactifs</co: 2:[0],4:[0]> ; <co>plusieurs P1 critiques non résolus</co: 2:[0],4:[0]>
- **Problèmes ouverts COORD1 :** <co>Route paiement sans vérification Stripe (P1-1)</co: 2:[0],4:[0]> ; <co>route remboursement cosmétique (P1-2)</co: 2:[0],4:[0]> ; <co>migration T-015 avec doublon préfixe 0022</co: 2:[0],4:[0]> ; <co>locks orphelins</co: 2:[0],4:[0]> ; <co>perte de traçabilité docs</co: 2:[0],4:[0]> ; <co>attribution tâches en attente</co: 2:[0],4:[0]>
- **Billetterie :** Anti-surréservation, gestion des quotas par palier
- **Pages publiques :** Vitrine avec expiration (gratuit) ou portfolio payant (10€/mois)
- **Questionnaires :** Éditeur type Google Forms, statistiques, accès public optionnel
- **Chatter :** Commentaires internes sur 5 fiches métier, pièces jointes, mentions @utilisateur

---

## 🚧 Points en cours de développement

### 📋 Migration des données réelles
- [ ] Migrer les données depuis Google Sheets vers PostgreSQL
- [ ] Valider l'intégrité des données financières et des contacts

### 🔄 Modules à re-cadrer pour cette architecture
- [ ] GED (Gestion Électronique de Documents)
- [ ] Signature électronique Universign
- [ ] Pilotage / Rappel hebdomadaire
- [ ] Mise à jour automatique des clients

### 🌐 Déploiement réel
- [ ] Attente de capacité disponible sur Oracle Cloud Ampere A1.Flex (Paris)
- [ ] Tests d'intégration avec base Postgres dédiée par client

---

## ❓ Questions nécessaires pour le rapport (mise à jour 2026-12-30)

### 1. Clarifications techniques (mise à jour)
- **Performance :** Quel est le volume de données attendu par client en production ?
- **Scalabilité :** Combien d'utilisateurs simultanés l'application doit-elle supporter ?
- **RGPD :** Le chiffrement des sauvegardes inclut-il les données personnelles stockées dans les volumes de fichiers ?

### 2. Intégrations et APIs
- **Brevo :** Quelle clé API réelle sera utilisée en production pour les envois d'emails ?
- **Stripe :** Les clés de production seront-elles configurées avant le lancement ?
- **WhatsApp :** L'intégration WhatsApp pour les notifications financières est-elle prioritaire maintenant ?

### 3. Déploiement et infrastructure
- **DNS :** Le nom de domaine final pour chaque client est-il déjà réservé et configuré ?
- **SSL :** Les certificats TLS automatiques via Traefik sont-ils opérationnels pour tous les sous-domaines ?
- **Monitoring :** L'instance GlitchTip est-elle accessible depuis les conteneurs clients ?

### 4. Données et migration
- **Plan de migration :** Quelle est la date cible pour la migration complète des données réelles ?
- **Validation :** Un processus de validation des données migrées est-il défini avant mise en production ?
- **Rollback :** En cas de problème lors de la migration, existe-t-il un plan de retour en arrière ?

### 5. Utilisation et adoption
- **Formation :** Les utilisateurs finaux (administrateurs, gestionnaires) auront-ils besoin de formation ?
- **Support :** Quel niveau de support technique est attendu pour les premiers clients ?
- **Feedback :** Un mécanisme de collecte des retours utilisateurs est-il prévu en production ?

### 6. Conformité et sécurité
- **Audit :** Un audit de sécurité est-il prévu avant la mise en production ?
- **RGPD :** La fonctionnalité d'anonymisation des contacts est-elle conforme au droit à l'effacement (article 17) ?
- **Secrets :** Les secrets nécessaires (API_PUBLIQUE_CLE_PRIVEE, etc.) sont-ils prêts pour l'injection en production ?

### 7. Commercial et business
- **Tarification :** Les paliers Essentiel, Pro et Custom sont-ils finalisés avec leurs limites respectives ?
- **Onboarding :** Quel est le processus d'onboarding pour les premiers clients ?
- **SLA :** Des accords de niveau de service sont-ils définis pour les clients payants ?

---

## ❓ Questions COORDINATION supplémentaires (nouvelles 2026-12-30)

### 8. Urgence sécurité et correction P1
- **P1-1 Paiement :** Faut-il ajouter une étape de validation intermédiaire COORD1 avant toute mise en production pour vérifier la confirmation Stripe ?
- **P1-2 Remboursement :** Quel coordinateur est responsable de la décision finale : supprimer la route vs la corriger pour qu'elle appelle réellement Stripe ?
- **Priorité :** Quel ordre adopter pour les corrections urgentes : (1) Paiement P1-1, (2) Remboursement P1-2, (3) Ajouter try/catch modules route, (4) Résoudre écart migration ?

### 9. Migration T-015 et données
- **Doublon préfixe 0022 :** Choisir approche : (A) Régénérer snapshot + journaliser, (B) Retirer doublon + ajuster journal, (C) Nouvelle migration de mise en cohérence ?
- **Rollback migration :** Comment gérer l'absence de rollback natif pour les migrations Drizzle additives ?
- **Validation données :** Quel processus de validation appliquer avant d'exécuter `db:migrate` en production ?

### 10. Gestion locks et traçabilité
- **Locks orphelins :** Supprimer définitivement le lock de 2025-06-17 ou documenter la perte de traçabilité avec impact enregistré ?
- **Procédure nettoyage :** Faut-il ajouter une procédure automatique de nettoyage des locks dans les scripts de coordination ?
- **Documentation perdue :** Comment rétablir la traçabilité des audits 1-2 supprimés le 2026-12-30 01:31 ? (backup, nouvelle documentation, accepter la perte)

### 11. Processus COORD1 et gouvernance
- **Attribution tâches :** Quel coordinateur doit être officiellement attribué comme propriétaire de T-015 : coord-3ouu (lecture seule) ou autre coordinateur ?
- **GO COORD1 :** Faut-il ajouter une étape explicite de "GO COORD1" pour valider le passage EN_COURS → FAIT, ou l'audit P1 est-il suffisant ?
- **ACK en attente :** Faut-il ajouter une ligne ACK COORD1 ciblant exactement chaque session en attente avant d'autoriser de nouvelles attributions ?

### 12. Schéma de nommage et documentation
- **Convention fichiers :** Adopter docs/coord-* (recommandé) ou créer docs/phase1-* ? Faut-il migrer les fichiers existants ?
- **Documentation accès :** Comment COORD1 accède-t-il actuellement aux rapports via le schéma actuel ? Faut-il ajouter des liens ou mises à jour ?

## 📈 Prochaines étapes recommandées


1. **Priorité immédiate :** Obtenir les clés API réelles (Brevo, Stripe, DeepL)
2. **Semaine prochaine :** Finaliser la migration des données et définir la date de lancement pilote
3. **Mois prochain :** Déployer le premier client en environnement de test avec monitoring complet
4. **Documentation :** Rédiger les guides d'utilisation pour chaque rôle utilisateur

---

## 📝 Notes et observations

- Le projet est techniquement solide avec une architecture bien pensée
- La séparation par conteneurs et bases de données par client assure une isolation complète
- La gestion des quotas et des limites par palier est bien implémentée
- Les tests unitaires couvrent les aspects critiques (authentification, autorisation, validation)
- L'absence de pagination pourrait poser problème à grande échelle
- Le limiteur de tentatives en mémoire devrait être remplacé par un compteur partagé pour le multi-instance

*Fin du rapport*

---

**Fichiers de référence :
- rapport-final-compilateur.md (rapport final compilé avec toutes les questions)**
- README.md (documentation complète)
- src/lib/ (ensemble des services métier)
- docker-compose.yml (infrastructure)
- drizzle/ (migrations de schéma)
- e2e/ (tests de bout en-en-bout)