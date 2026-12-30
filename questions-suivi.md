# Questions Suivi - Projet MIDAS ERP

## ❓ Questions Immédiates (à répondre avant production)

### 1. Infrastructure et Déploiement
- [ ] **Hébergeur VPS :** Quel fournisseur choisir (Hetzner vs OVH vs Oracle Cloud) et pourquoi ?
- [ ] **Migration données :** Stratégie exacte pour migrer de Google Sheets à PostgreSQL sans interruption
- [ ] **Basculement automatique :** Faut-il ajouter un compteur partagé (Redis/Postgres) pour le limitateur de tentatives ?

### 2. Intégrations Tiers (Bloquant pour production)
- [ ] **Brevo :** Qui fournit la clé API pour les 300 envois/jour gratuits ?
- [ ] **Stripe :** Clé API nécessaire pour les renouvellements vitrine à 5€/mois
- [ ] **Age chiffrement :** Clé publique à générer, clé privée à stocker dans le coffre-fort de l'association
- [ ] **GlitchTip :** DSN Sentry à configurer pour l'observabilité en production

### 3. Internationalisation
- [ ] **Langues par défaut :** Quelles langues activer systématiquement (en dehors de la config client) ?
- [ ] **Interface admin :** Faut-il ajouter une interface pour gérer les traductions manuellement ?
- [ ] **Noms propres :** Comment gérer les noms d'artistes qui ne doivent pas être traduits ?

### 4. Tarification et Limites
- [ ] **Seuil exact :** À quel montant exact une association passe-t-elle en tarification PME (~81 000€/an) ?
- [ ] **Alertes contacts :** Faut-il envoyer des alertes proactives avant d'atteindre le plafond de 150 contacts email ?
- [ ] **Pages publiques :** Faut-il ajouter des alertes J-30/J-21/J-14/J-7 pour les renouvellements ?

### 5. Sécurité et RGPD
- [ ] **Révocation API :** Faut-il ajouter un mécanisme de révocation immédiate des jetons API ?
- [ ] **Expiration pages :** Comment gérer l'expiration des pages publiques au palier gratuit (365 jours) ?

## 📋 Questions Technique

### Architecture
- [ ] **WebSocket :** Faut-il ajouter un système de notifications en temps réel pour le chatter ?
- [ ] **Search :** Comment implémenter la recherche full-text sur les événements et contacts ?
- [ ] **PDF :** Génération de PDF pour les factures et attestations - bibliothèque à choisir ?

### Performance
- [ ] **Pagination :** À partir de quel volume de données ajouter la pagination sur les listes ?
- [ ] **Cache :** Faut-il ajouter un cache Redis pour les données fréquemment lues ?

### Développement
- [ ] **Tests intégration :** Comment tester les routes API avec une base Postgres de test ?
- [ ] **Source maps :** Faut-il configurer l'upload des source maps vers GlitchTip en production ?

## 🔄 Questions Process

- [ ] **Responsable SyntaxError :** Qui corrige le script `check-routes-zod.mjs` ? (Deadline : avant prochaine mise en prod)
- [ ] **Validation :** Faut-il ajouter une étape CI pour vérifier la présence des clés de chiffrement avant déploiement ?
- [ ] **Documentation :** Qui met à jour le README avec les décisions prises pendant ce chantier ?
