# Guide de formation — Rôle Administrateur

> **Version** : 1.0 (31/12/2026) — Basé sur `src/lib/autorisation.ts` (MATRICE) et `src/components/barre-navigation.tsx` (navigation RBAC réelle). Ce guide décrit l'expérience complète d'un administrateur sur un conteneur client MIDAS ERP.

---

## 1. Vous êtes Administrateur — profil et périmètre

| Aspect | Détail |
|--------|--------|
| **Rôle technique** | `administrateur` (valeur exacte en base `utilisateurs.role`) |
| **Périmètre** | **Tous les modules** de l'ERP client, sans exception. Vous êtes le seul à pouvoir gérer les comptes utilisateurs, les clés API, les webhooks, les connecteurs de prospection et le paramétrage entité (SIRET, TVA, soldes d'ouverture). |
| **Navigation** | Barre de navigation **complète** : tous les liens du tableau `SECTIONS` + « Support » (ou « Tickets SAV » côté registre) + « API publique » + « Modules » (store actif). Le bouton « Scan billets » est visible. |
| **Session** | Cookie `session` (HMAC, 12 h). Déconnexion via le bouton en haut à droite. |
| **Premier admin** | Créé hors UI : `ADMIN_EMAIL=… ADMIN_MOT_DE_PASSE=… npm run db:creer-admin` (mot de passe ≥ 12 caractères). Rejouer = mise à jour du mot de passe. |

> **Rappel** : L'isolation entre clients se fait **par infrastructure** (un conteneur + une base Postgres par client). Il n'y a **jamais** de filtre `client_id` dans les requêtes métier.

---

## 2. Connexion et première prise en main

1. Ouvrez `https://<sous-domaine>.midaserp.com` (ex. `association-x.midaserp.com`).
2. Page `/login` : saisissez l'e-mail et le mot de passe définis à la création.
3. Après connexion : vous arrivez sur `/` (page d'accueil, redirige vers `/pilotage` si autorisé).
4. **Barre de navigation** (haut) : toutes les sections sont visibles. Utilisez la **palette de commande** (⌘K / Ctrl+K) pour accéder rapidement à n'importe quelle page.
5. **Notifications** (cloche) : centre de notifications + encart « Mentions » (mentions `@vous` dans le Chatter).
6. **Déconnexion** : bouton en bas de la barre latérale.

> **Astuce** : La session dure 12 h. Pas de « Se souvenir de moi » — la sécurité prime.

---

## 3. Vos modules au quotidien (pages accessibles & actions principales)

> **Légende** : 📋 Liste | ➕ Création | ✏️ Édition | 🗑️ Suppression | 🔍 Détail | ⚙️ Paramètres

| Module (URL) | Table(s) MATRICE | Droits | Actions principales | Pièges fréquents |
|--------------|------------------|--------|---------------------|-----------------|
| **Tableau de bord** (`/pilotage`) | `tableauBord` | L | Vue d'ensemble : KPI trésorerie, diffusion, questionnaires, prochaines dates | Rien — lecture seule |
| **Événements** (`/evenements`) | `evenements`, `diffusion` | L/E/S | Créer/éditer/publier/archiver un événement ; gérer la billetterie ; associer artistes & lieux ; suivre la diffusion multi-plateformes | La publication déclenche l'affichage sur la vitrine publique (`/vitrine/evenements`) si l'option portfolio est active |
| **Lieux** (`/lieux`) | `lieux` | L/E/S | Créer/éditer/supprimer des lieux (adresse, capacité, contacts) | Suppression refusée si des événements y sont liés (FK) → 409 |
| **Artistes** (`/artistes`) | `artistes` | L/E/S | Créer/éditer/supprimer des fiches artistes (bio, cachet, contact) ; lier à un compte utilisateur (rôle `artiste`) via `utilisateurs.artiste_id` | Lier un artiste à un compte `artiste` donne accès à `/mes-evenements` et `/mes-paiements` pour cet artiste |
| **Contacts** (`/contacts`) | `contacts` | L/E/S | Gérer l'annuaire (particuliers, structures) ; plafond `PLAFOND_CONTACTS_EMAIL` (Essentiel = 150 e-mails) ; anonymisation RGPD (`/api/contacts/[id]/anonymiser`) | Dépassement plafond = refus bloquant avec message d'invitation à upgrader |
| **Billets** (`/billets`) | `billets` | L/E/S | Configurer les tarifs (gratuits, payants, early-bird) ; émission manuelle ; suivi des ventes ; **Scan billets** (`/billets/scan`, caméra) | Le scan n'est dispo que si vous avez `billets:ecriture` (vous l'avez) |
| **Paiements** (`/paiements`) | `paiements` | L/E/S | Enregistrer paiements (espèces, chèque, virement, Stripe) ; rapprochement ; export comptable | Les paiements Stripe sont créés automatiquement via webhook `/api/stripe/webhook` |
| **Mouvements** (`/mouvements`) | `mouvements` | L/E/S | Comptabilité de trésorerie (recettes/dépenses) ; ventilation analytique ; lettrage | Base de l'export FEC |
| **Export FEC** (`/export-fec`) | `mouvements` | L | Générer le FEC (Format d'Échange Comptable) pour l'expert-comptable | Vérifier que `ASSOCIATION_SIREN` est renseigné dans `.env` |
| **Échéances** (`/echeances`) | `echeances` | L/E/S | Suivi des créances/dettes (échéanciers locatifs, subventions, cachets) | Alertes J-30/J-21/J-14/J-7/J-0 sur le tableau de bord |
| **Financements** (`/financements`) | `financements` | L/E/S | Subventions, mécénat, crowdfunding ; suivi des versements et justificatifs | Liés aux mouvements pour la trésorerie |
| **Adhérents** (`/adherents`) | `adherents` | L/E/S | Fiches adhérents ; historique cotisations ; relances ; export liste | Génération de cotisations en lot depuis `/cotisations` |
| **Cotisations** (`/cotisations`) | `cotisations` | L/E/S | Modèles de cotisation (montant, périodicité) ; génération annuelle ; liens de paiement Stripe | Lien de paiement = page publique `/cotisations/[id]/payer` |
| **Dons** (`/dons`) | `dons` | L/E/S | Enregistrement dons (manuel + Stripe) ; reçus fiscaux (PDF) ; exports | Même logique que cotisations pour les reçus |
| **Relevés bancaires** (`/releves-bancaires`) | `relevesBancaires` | L/E/S | Import OFX/CSV ; rapprochement automatique / manuel avec mouvements | Nécessite `MINIO_ENDPOINT` si GED sur MinIO pour stocker les fichiers |
| **Budget** (`/budget`) | `budget` | L/E/S | Budget prévisionnel par ligne (recettes/dépenses) ; suivi réalisé vs prévisionnel | Base des alertes trésorerie sur `/pilotage` |
| **Paramètres financiers** (`/parametres-financiers`) | `parametresFinanciers` | L/E | Profil org (association/PME), taux réserve URSSAF, TVA prévisionnelle | Réservé admin + gestionnaire (pas MC) |
| **Matériel** (`/materiel`) | `materiel` | L/E/S | Inventaire matériel (son, lumière, scène) ; prêts ; maintenance | MC a aussi L/E sur cette table |
| **Échanges** (`/echanges`) | `echanges` | L/E/S | Historique mails/appels/rencontres avec contacts/artistes/lieux | Pas de droit MC |
| **Consentements** (`/consentements`) | `consentements` | L/E/S | RGPD : suivi des consentements (newsletter, photos, données) | Lié à l'anonymisation contacts |
| **Utilisateurs** (`/utilisateurs`) | `utilisateurs` | L/E/S | **Réservé administrateur** : créer/comptes, rôles, mots de passe, activation/désactivation, lier `artiste_id` | Garde-fou : impossible de supprimer/désactiver le dernier admin actif |
| **Pages publiques** (`/pages-publiques`) | `pagesPubliques` | L/E/S | Vitrine simple (actus, infos) : créer/éditer/publier/archiver ; syntaxe riche (`**gras**`, `*italique*`, listes) ; photos (plafonds par palier) ; expiration 365 j (gratuit) ; renouvellement 5 € (Stripe) | Plafonds : `PLAFOND_PAGES_PUBLIQUES` (nb pages), `PAGES_PUBLIQUES_MAX_PHOTOS`, `PAGES_PUBLIQUES_MAX_MO` |
| **Paramètres vitrine** (`/parametres-vitrine`) | `vitrineInformations` | L/E | Infos org (adresse, horaires, contact) pour `/vitrine/informations` et portfolio | Option portfolio vitrine (10 €/mois) requise pour `/vitrine/evenements` et `/vitrine/informations` publics |
| **Questionnaires** (`/questionnaires`) | `questionnaires` | L/E/S | Éditeur type Google Forms (texte, choix, échelle, date, e-mail) ; modèles « Satisfaction » / « Inscription » ; statut brouillon/publié/archivé ; accès public optionnel → `/repondre/[id]` | Stats (`/questionnaires/[id]/statistiques`) : décomptes par choix, réponses brutes texte — jamais croisées avec identité |
| **Documents** (`/documents`) | `documents` | L/E/S | GED : upload (PDF, images), classification, signature électronique (UniversalSign, optionnel) ; plafonds `PLAFOND_DOCUMENTS_MO` / `NOMBRE` | Artiste accède à SES documents via `/mes-documents` (scopé par `artiste_id`) |
| **WhatsApp Groupes** (`/whatsapp-groupes`) | `whatsappGroupes` | L/E/S | **Réservé administrateur** : configurer les groupes de notification (alertes financières, billetterie, support) | Écrit vers service tiers — secret `WHATSAPP_TOKEN` requis |
| **Prospection** (`/prospection`) | `campagnesProspection`, `messagesProspection` | L/E/S | Campagnes multi-canal (mail, Insta, WhatsApp) ; séquences ; suivi réponses | Connecteurs chiffrés (`CONNECTEURS_PROSPECTION_CLE` obligatoire) |
| **Comptes de prospection** (`/parametres-prospection`) | `connecteursProspection` | L/E/S | **Réservé administrateur** : saisie des secrets (jetons mail, WhatsApp Business, Instagram) | Secrets chiffrés au repos — sans `CONNECTEURS_PROSPECTION_CLE` = erreur explicite |
| **Support** (`/support`) | `tickets` | L/E | Ouvrir/suivre vos tickets vers l'équipe MIDAS (registre central) | Côté conteneur client = vos tickets uniquement |
| **API publique** (`/parametres-api`) | `clesApi` | L/E/S | **Réservé administrateur** : créer/révoquer des clés API (scopes `table:droit`, ex. `evenements:lecture`) ; secret affiché **une seule fois** | Jeton Ed25519 vérifié localement (`API_PUBLIQUE_CLE_PUBLIQUE`) — `clientId === CLIENT_ID` |
| **Modules actifs** (`/modules-actifs`) | — | L | Modules du store souscrits par la structure (interroge le registre central) | Repli non bloquant si registre injoignable (cache 5 min + `VITRINE_PORTFOLIO_ACTIVE`) |
| **Erreurs** (`/erreurs`) | `erreursApplication` | E | **Écriture seule** (signalement) — lecture réservée rôle `editeur` (équipe MIDAS) | Vous ne voyez **pas** cette page (filtrée par RBAC) |
| **Retours utilisateurs** (`/retours-utilisateurs`) | `demandesAmelioration` | E | **Écriture seule** — lecture/traitement réservés `editeur` | Vous ne voyez **pas** cette page |

> **Note** : Les pages « Erreurs » et « Retours utilisateurs » n'apparaissent **pas** dans votre navigation (droits `lecture` absents pour `administrateur` sur ces tables). Elles sont réservées à l'équipe MIDAS (`editeur`).

---

## 4. Vos droits exacts (MATRICE simplifiée)

| Table / Domaine | Lecture | Écriture | Suppression | Commentaire |
|-----------------|---------|----------|-------------|-------------|
| **Toutes les tables métier** (17 tables + annexes) | ✅ | ✅ | ✅ | Plein contrôle |
| `utilisateurs` (comptes, rôles, MDP, `artiste_id`) | ✅ | ✅ | ✅ | **Réservé admin** — garde-fou dernier admin |
| `whatsappGroupes` (config notification tiers) | ✅ | ✅ | ✅ | **Réservé admin** |
| `clesApi` (clés API publique) | ✅ | ✅ | ✅ | **Réservé admin** |
| `webhooksAbonnements` (webhooks sortants) | ✅ | ✅ | ✅ | **Réservé admin** |
| `connecteursProspection` (secrets mail/Insta/WhatsApp) | ✅ | ✅ | ✅ | **Réservé admin** |
| `parametresEntite`, `tauxTva`, `importsSoldeOuverture` (onboarding D1) | ✅ | ✅ | ❌/✅ | **Réservé admin** — engageant comptable |
| `erreursApplication` | ❌ | ✅ | ❌ | Signalement uniquement — lecture `editeur` |
| `demandesAmelioration` | ❌ | ✅ | ❌ | Signalement uniquement — lecture `editeur` |
| `modules` (modération store, registre central) | ✅ | ✅ | ✅ | **Registre central uniquement** — pas sur conteneur client |

> **Règle d'or** : La MATRICE est **deny-by-default**. Toute nouvelle table ajoutée au schéma **doit** y être déclarée explicitement. Pas de vérification de rôle « ad hoc » dans le code.

---

## 5. Cas d'usage typiques (parcours bout en bout)

### 5.1 Onboarding complet d'un nouveau client (votre première session)
1. **Paramètres financiers** → renseigner profil (association/PME), SIRET, TVA, taux réserve URSSAF.
2. **Utilisateurs** → créer comptes : vous (admin), 1–2 gestionnaires, éventuellement MC, artistes.
3. **Lieux** → saisir vos salles habituelles.
4. **Artistes** → créer fiches ; lier les comptes `artiste` pour l'espace libre-service.
5. **Pages publiques** → créer 2–3 actus + page « Infos pratiques » ; publier.
6. **Paramètres vitrine** → remplir adresse, horaires, contact ; activer portfolio si souscrit.
7. **API publique** → créer une clé pour votre site web / Zapier / Make (scopes `evenements:lecture`, `billets:ecriture`).
8. **WhatsApp Groupes** → configurer alertes (optionnel, nécessite `WHATSAPP_TOKEN`).
9. **Test** : acheter un billet test → scan → vérifier paiement → export FEC.

### 5.2 Gestion d'un événement (du début à la fin)
1. **Événements → Nouveau** : titre, dates, lieu, billetterie (tarifs), artistes, description publique.
2. **Publication** : basculer en « Publié » → apparaît sur `/vitrine/evenements` (si portfolio) et billetterie ouverte.
3. **Diffusion** : onglet « Diffusion » → cocher plateformes (HelloAsso, OpenAgenda, etc.) → suivre l'avancement (badge coloré).
4. **Billets** : ventes en ligne (Stripe) + guichet (espèces/chèque) → `/billets` liste tout.
5. **Jour J** : `/billets/scan` (mobile) pour contrôle entrée.
6. **Post-événement** : questionnaire « Satisfaction » (modèle prérempli) → envoyer aux participants → stats sur `/pilotage`.
7. **Comptabilité** : paiements rapprochés → mouvements ventilés → export FEC mensuel.

### 5.3 Gestion des adhérents et cotisations (cycle annuel)
1. **Adhérents** : importer / créer fiches (contact, consentement RGPD).
2. **Cotisations → Modèles** : définir montants, périodicités, réductions.
3. **Cotisations → Générer** : lot annuel → crée lignes + liens paiement Stripe.
4. **Relances** : filtrer impayés → envoyer mails (via Brevo, quota arbitré par registre).
5. **Reçus fiscaux** : générés automatiquement pour dons/cotisations éligibles (PDF).
6. **Clôture** : export liste adhérents à jour pour AG.

### 5.4 Administration utilisateurs & sécurité
- **Nouveau gestionnaire** : `/utilisateurs/nouveau` → rôle `gestionnaire` → MDP temporaire → envoi mail (Brevo).
- **Artiste** : créer fiche `/artistes/nouveau` → `/utilisateurs/nouveau` rôle `artiste` → champ `artiste_id` = fiche créée.
- **Rotation MDP admin** : `ADMIN_EMAIL=… ADMIN_MOT_DE_PASSE=… npm run db:creer-admin` (hors UI).
- **Révocation clé API** : `/parametres-api` → bouton « Révoquer » → jetons existants valides max 1 h (limite connue).

---

## 6. Questions fréquentes (FAQ Administrateur)

| Question | Réponse |
|----------|---------|
| **Comment ajouter un gestionnaire ?** | `/utilisateurs/nouveau` → rôle `gestionnaire` → mot de passe ≥ 12 caractères. L'utilisateur reçoit un mail (si Brevo configuré) avec lien de connexion. |
| **Un artiste ne voit pas ses dates.** | Vérifiez : 1) fiche Artiste existe (`/artistes`) 2) compte utilisateur rôle `artiste` créé 3) champ `artiste_id` du compte = ID de la fiche. |
| **Pourquoi le plafond contacts bloque à 150 ?** | Palier **Essentiel** = 150 contacts avec e-mail (variable `PLAFOND_CONTACTS_EMAIL=150` injectée à la provision). Upgrade vers Pro = limite levée. |
| **Comment activer la vitrine portfolio ?** | Option payante (10 €/mois) gérée au registre central. Le conteneur la détecte via `/api/licence/verifier` (cache 5 min). Variable de repli : `VITRINE_PORTFOLIO_ACTIVE=true` en local. |
| **Le scan billets ne marche pas sur mobile.** | Caméra autorisée **uniquement** sur `/billets/scan` (en-tête `Permissions-Policy` dans `next.config.ts`). HTTPS obligatoire (certificat valide). |
| **Puis-je supprimer un utilisateur ?** | Oui, **sauf** le dernier administrateur actif (garde-fou). Désactivation préférée (conserve l'historique). |
| **Comment changer le montant du renouvellement page publique ?** | Variable `STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES` (défaut 500 = 5 €) dans `.env` du conteneur. Nécessite `STRIPE_SECRET_KEY` + webhook configuré. |
| **Où sont les logs d'erreurs ?** | Table `erreurs_application` (page `/erreurs` — **réservée équipe MIDAS**). Vous ne la voyez pas. Pour déboguer : `docker compose logs app` sur le serveur. |

---

## 7. Qui appeler en cas de problème ?

| Situation | Contact / Ressource |
|-----------|---------------------|
| **Problème technique conteneur** (build, migration, DB) | Équipe MIDAS — voir `docs/sav-modele-operatoire.md` (en cours de rédaction) |
| **Question facturation / abonnement / palier** | Équipe MIDAS — ticket via `/support` (vos tickets uniquement) |
| **Incident sécurité / fuite de données** | `security@midaserp.com` (procédure RGPD) |
| **Demande d'évolution / bug produit** | Bouton « Retour utilisateur » (en bas à droite) → table `demandesAmelioration` → lu par rôle `editeur` |
| **Clé API perdue / révoquée** | Recréez-en une via `/parametres-api` (ancienne invalide immédiatement, jetons max 1 h) |

> **Références** : `README.md` (architecture, limites), `docs/guide-livraison-demo.md` (parcours démo), `AGENTS.md` (conventions, commandes).