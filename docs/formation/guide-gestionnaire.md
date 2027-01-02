# Guide de formation — Rôle Gestionnaire

> **Version** : 1.0 (31/12/2026) — Basé sur `src/lib/autorisation.ts` (MATRICE) et `src/components/barre-navigation.tsx` (navigation RBAC réelle). Ce guide décrit l'expérience d'un gestionnaire au quotidien sur un conteneur client MIDAS ERP.

---

## 1. Vous êtes Gestionnaire — profil et périmètre

| Aspect | Détail |
|--------|--------|
| **Rôle technique** | `gestionnaire` (valeur exacte en base `utilisateurs.role`) |
| **Périmètre** | **Opérationnel complet** : vous gérez les événements, la billetterie, les adhérents, la comptabilité, les documents, la prospection — **mais pas l'administration sensible** (utilisateurs, clés API, webhooks, connecteurs, paramétrage entité/TVA/soldes). |
| **Navigation** | Barre de navigation **quasi complète** : tous les liens du tableau `SECTIONS` **sauf** : `Artistes`, `Utilisateurs`, `WhatsApp Groupes`, `Erreurs`, `Retours utilisateurs`, `Store (modération)`. S'affichent : `Support` (vos tickets), `API publique`, `Modules actifs`. Le bouton « Scan billets » est visible. |
| **Session** | Cookie `session` (HMAC, 12 h). Déconnexion via le bouton en haut à droite. |
| **Création** | Par un administrateur via `/utilisateurs/nouveau` → rôle `gestionnaire`. |

> **Différence clé vs Administrateur** : Vous ne voyez **pas** les onglets `Artistes` (création fiches), `Utilisateurs` (comptes/roles/MDP), `WhatsApp Groupes`, `Paramètres prospection` (secrets), `Paramètres financiers` (profil/TVA — *correction : vous y avez accès en L/E*), `API publique` (clés), `Erreurs`, `Retours utilisateurs`, `Store modération`. Vous **avez** `Paramètres financiers` en lecture/écriture.

---

## 2. Connexion et première prise en main

1. Ouvrez `https://<sous-domaine>.midaserp.com`.
2. Page `/login` : e-mail + mot de passe fournis par l'administrateur.
3. Arrivée sur `/pilotage` (tableau de bord) — vue lecture seule des KPI.
4. **Barre de navigation** : toutes vos sections accessibles. Palette ⌘K / Ctrl+K pour aller vite.
5. **Notifications** (cloche) : centre + mentions `@vous` (Chatter).
6. **Déconnexion** : bouton bas de barre latérale.

> **Astuce** : La session 12 h expire sans avertissement. Sauvegardez vos brouillons (questionnaires, pages publiques) avant pause longue.

---

## 3. Vos modules au quotidien (pages accessibles & actions principales)

> **Légende** : 📋 Liste | ➕ Création | ✏️ Édition | 🗑️ Suppression | 🔍 Détail | ⚙️ Paramètres

| Module (URL) | Table(s) MATRICE | Droits | Actions principales | Pièges fréquents |
|--------------|------------------|--------|---------------------|-----------------|
| **Tableau de bord** (`/pilotage`) | `tableauBord` | L | KPI trésorerie, diffusion, questionnaires, prochaines dates | Lecture seule — pas d'action |
| **Événements** (`/evenements`) | `evenements`, `diffusion` | L/E | Créer/éditer/publier/archiver ; billetterie ; artistes/lieux (liaison only) ; diffusion multi-plateformes | **Pas de suppression** d'événements (réservé admin). Pas de création artistes/lieux (liens vers existants only). |
| **Lieux** (`/lieux`) | `lieux` | L/E | Créer/éditer lieux (adresse, capacité, contacts) | **Pas de suppression** (réservé admin). FK blocage si événements liés. |
| **Contacts** (`/contacts`) | `contacts` | L/E | Annuaire ; plafond `PLAFOND_CONTACTS_EMAIL` (Essentiel = 150) ; anonymisation RGPD | **Pas de suppression** (admin). Dépassement = refus bloquant + message upgrade. |
| **Billets** (`/billets`) | `billets` | L/E | Configurer tarifs ; émission manuelle ; suivi ventes ; **Scan billets** (`/billets/scan`) | **Pas de suppression** (admin). Scan dispo (vous avez `billets:ecriture`). |
| **Paiements** (`/paiements`) | `paiements` | L/E | Enregistrer paiements (espèces, chèque, virement, Stripe) ; rapprochement | **Pas de suppression** (admin). Stripe auto via webhook. |
| **Mouvements** (`/mouvements`) | `mouvements` | L/E | Comptabilité trésorerie ; ventilation analytique ; lettrage | **Pas de suppression** (admin). Base export FEC. |
| **Export FEC** (`/export-fec`) | `mouvements` | L | Générer FEC pour expert-comptable | Vérifier `ASSOCIATION_SIREN` dans `.env` |
| **Échéances** (`/echeances`) | `echeances` | L/E | Suivi créances/dettes (locatif, subventions, cachets) | **Pas de suppression** (admin). Alertes J-30…J-0 sur `/pilotage`. |
| **Financements** (`/financements`) | `financements` | L/E | Subventions, mécénat, crowdfunding ; versements, justificatifs | **Pas de suppression** (admin). Liés aux mouvements. |
| **Adhérents** (`/adherents`) | `adherents` | L/E | Fiches adhérents ; historique cotisations ; relances ; export | **Pas de suppression** (admin). Génération cotisations via `/cotisations`. |
| **Cotisations** (`/cotisations`) | `cotisations` | L/E | Modèles (montant, périodicité) ; génération annuelle ; liens paiement Stripe | **Pas de suppression** (admin). Lien public `/cotisations/[id]/payer`. |
| **Dons** (`/dons`) | `dons` | L/E | Enregistrement dons + reçus fiscaux (PDF) ; exports | **Pas de suppression** (admin). Même logique reçus que cotisations. |
| **Relevés bancaires** (`/releves-bancaires`) | `relevesBancaires` | L/E | Import OFX/CSV ; rapprochement auto/manuel avec mouvements | **Pas de suppression** (admin). MinIO requis pour stocker fichiers. |
| **Budget** (`/budget`) | `budget` | L/E | Budget prévisionnel par ligne ; suivi réalisé vs prévisionnel | **Pas de suppression** (admin). Base alertes trésorerie. |
| **Paramètres financiers** (`/parametres-financiers`) | `parametresFinanciers` | L/E | Profil org, taux réserve URSSAF, TVA prévisionnelle | **Vous y avez accès** (L/E) — pas MC. Engageant pour prévisions. |
| **Matériel** (`/materiel`) | `materiel` | L/E | Inventaire (son, lumière, scène) ; prêts ; maintenance | **MC a aussi L/E** — table partagée. Pas de suppression (admin). |
| **Échanges** (`/echanges`) | `echanges` | L/E | Historique mails/appels/rencontres (contacts, artistes, lieux) | **Pas MC**. Pas de suppression (admin). |
| **Consentements** (`/consentements`) | `consentements` | L/E | RGPD : suivi consentements (newsletter, photos, données) | **Pas MC**. Pas de suppression (admin). Lié anonymisation. |
| **Pages publiques** (`/pages-publiques`) | `pagesPubliques` | L/E | Vitrine simple : créer/éditer/publier/archiver ; syntaxe riche ; photos ; expiration 365 j (gratuit) ; renouvellement 5 € | **Pas de suppression** (admin). Plafonds par palier. |
| **Paramètres vitrine** (`/parametres-vitrine`) | `vitrineInformations` | L/E | Infos org pour `/vitrine/informations` et portfolio | **Pas de suppression**. Option portfolio (10 €/mois) requise pour pages publiques étendues. |
| **Questionnaires** (`/questionnaires`) | `questionnaires` | L/E | Éditeur Forms (texte, choix, échelle, date, e-mail) ; modèles ; brouillon/publié/archivé ; accès public → `/repondre/[id]` | **MC = lecture seule**. Stats : décomptes choix, réponses brutes — jamais croisées identité. |
| **Documents** (`/documents`) | `documents` | L/E | GED : upload (PDF, images), classification, signature (UniversalSign, optionnel) ; plafonds `PLAFOND_DOCUMENTS_MO` / `NOMBRE` | **Pas MC** (données perso/financières). Artiste → `/mes-documents` (scopé). |
| **Prospection** (`/prospection`) | `campagnesProspection`, `messagesProspection` | L/E | Campagnes multi-canal (mail, Insta, WhatsApp) ; séquences ; suivi réponses | **Pas MC**. Connecteurs chiffrés (`CONNECTEURS_PROSPECTION_CLE` requis). |
| **Support** (`/support`) | `tickets` | L/E | Ouvrir/suivre vos tickets vers équipe MIDAS | Côté conteneur = vos tickets only. |
| **API publique** (`/parametres-api`) | `clesApi` | L | **Lecture seule** — création/révocation réservée admin | Vous voyez les clés existantes, scopes, dernière utilisation. |
| **Modules actifs** (`/modules-actifs`) | — | L | Modules store souscrits (interroge registre central) | Repli non bloquant (cache 5 min + `VITRINE_PORTFOLIO_ACTIVE`). |

> **Modules invisibles pour vous** : `Artistes` (création fiches), `Utilisateurs`, `WhatsApp Groupes`, `Comptes de prospection` (secrets), `Erreurs`, `Retours utilisateurs`, `Store (modération)`. L'onglet `Artistes` n'apparaît pas car vous n'avez pas `artistes:lecture` dans la MATRICE.

---

## 4. Vos droits exacts (MATRICE simplifiée)

| Table / Domaine | Lecture | Écriture | Suppression | Commentaire |
|-----------------|---------|----------|-------------|-------------|
| `evenements`, `diffusion` | ✅ | ✅ | ❌ | Cœur métier — pas suppression |
| `lieux` | ✅ | ✅ | ❌ | Pas suppression (FK événements) |
| `artistes` | ❌ | ❌ | ❌ | **Invisible** — réservé admin |
| `contacts` | ✅ | ✅ | ❌ | Plafond Essentiel 150 e-mails |
| `billets` | ✅ | ✅ | ❌ | Scan dispo (`ecriture`) |
| `paiements` | ✅ | ✅ | ❌ | Stripe auto |
| `mouvements` | ✅ | ✅ | ❌ | Base FEC |
| `echeances` | ✅ | ✅ | ❌ | Alertes `/pilotage` |
| `financements` | ✅ | ✅ | ❌ | Liés mouvements |
| `adherents` | ✅ | ✅ | ❌ | Génération cotisations |
| `cotisations` | ✅ | ✅ | ❌ | Liens paiement Stripe |
| `dons` | ✅ | ✅ | ❌ | Reçus fiscaux |
| `relevesBancaires` | ✅ | ✅ | ❌ | Import OFX/CSV |
| `budget` | ✅ | ✅ | ❌ | Prévisions vs réalisé |
| `parametresFinanciers` | ✅ | ✅ | ❌ | **Vous y avez accès** (contrairement à MC) |
| `materiel` | ✅ | ✅ | ❌ | Partagé avec MC (L/E) |
| `echanges` | ✅ | ✅ | ❌ | Historique relationnel |
| `consentements` | ✅ | ✅ | ❌ | RGPD |
| `pagesPubliques` | ✅ | ✅ | ❌ | Vitrine + plafonds |
| `vitrineInformations` | ✅ | ✅ | ❌ | Infos org publiques |
| `questionnaires` | ✅ | ✅ | ❌ | MC = lecture seule |
| `documents` | ✅ | ✅ | ❌ | GED + signature — MC exclu |
| `campagnesProspection`, `messagesProspection` | ✅ | ✅ | ❌ | Multi-canal — secrets chiffrés |
| `tickets` (Support) | ✅ | ✅ | ❌ | Vos tickets only |
| `clesApi` (API publique) | ✅ | ❌ | ❌ | **Lecture seule** — admin gère |
| `utilisateurs`, `whatsappGroupes`, `webhooksAbonnements`, `connecteursProspection`, `parametresEntite`, `tauxTva`, `importsSoldeOuverture` | ❌ | ❌ | ❌ | **Réservé admin** |
| `erreursApplication`, `demandesAmelioration` | ❌ | ✅ | ❌ | Signalement only — lecture `editeur` |
| `modules` (store modération) | ❌ | ❌ | ❌ | Registre central only |

---

## 5. Cas d'usage typiques (parcours bout en bout)

### 5.1 Création et suivi d'un événement (votre pain quotidien)
1. **Événements → Nouveau** : titre, dates, lieu (existant ou création via `/lieux/nouveau`), billetterie (tarifs, quotas), description publique.
2. **Artistes** : lier des fiches existantes (créées par l'admin) — vous ne créez pas les fiches artistes.
3. **Publication** : basculer « Publié » → billetterie ouverte + apparition vitrine (si portfolio).
4. **Diffusion** : onglet « Diffusion » → cocher plateformes → suivre avancement (badge coloré sur liste événements).
5. **Billetterie** : ventes en ligne (Stripe auto) + guichet (vous émettez manuellement via `/billets`).
6. **Jour J** : `/billets/scan` sur mobile pour contrôle entrée.
7. **Post-événement** : lancer questionnaire « Satisfaction » (modèle prérempli) → lien public `/repondre/[id]` → stats sur `/questionnaires/[id]/statistiques` et `/pilotage`.

### 5.2 Gestion des adhérents & cotisations (cycle mensuel/annuel)
1. **Adhérents** : nouvelles fiches (contact, consentement) ; relances impayés (filtre + envoi mail Brevo).
2. **Cotisations → Modèles** : vérifier/adjouster montants, périodicités.
3. **Cotisations → Générer** : lot annuel ou mensuel → crée lignes + liens paiement Stripe uniques.
4. **Suivi** : `/cotisations` liste tout (payé/impayé/partiel) ; relances ciblées.
5. **Reçus** : générés auto pour cotisations/dons éligibles (PDF téléchargeable).

### 5.3 Comptabilité & trésorerie (hebdo)
1. **Mouvements** : saisir recettes/dépenses du jour ; ventilation analytique (poste, événement, financement).
2. **Relevés bancaires** : import OFX hebdo → rapprochement auto → créer mouvements manquants.
3. **Échéances** : vérifier échéances à venir (J-7) → relancer / provisionner.
4. **Export FEC** : mensuel pour expert-comptable (vérifier `ASSOCIATION_SIREN`).

### 5.4 Prospection salles / artistes (quotidien)
1. **Prospection → Nouvelle campagne** : nom, canal (mail/WhatsApp/Insta), modèle de message.
2. **Contacts** : importer / sélectionner destinataires (structures, programmateurs).
3. **Lancer** : envoi via connecteurs configurés par l'admin (secrets chiffrés).
4. **Suivi** : réponses, relances, qualification → transformer en événement / contact qualifié.

### 5.5 Documents & signature (ponctuel)
1. **Documents → Nouveau** : upload PDF (contrat, convention, facture) ; classer (type, événement, artiste).
2. **Signature** : si UniversalSign configuré → envoyer pour signature → suivi statut.
3. **Artiste** : accède à SES documents via `/mes-documents` (scopé par `artiste_id`).

---

## 6. Questions fréquentes (FAQ Gestionnaire)

| Question | Réponse |
|----------|---------|
| **Pourquoi je ne vois pas l'onglet « Artistes » ?** | Vous n'avez pas le droit `artistes:lecture` dans la MATRICE. Seuls les administrateurs créent/éditent les fiches artistes. Vous liez des artistes existants aux événements. |
| **Je ne peux pas supprimer un événement / lieu / contact.** | Normal : la **suppression** est réservée à l'administrateur sur toutes les tables métier. Utilisez « Archiver » (statut `archive`) ou désactivez la publication. |
| **Le plafond contacts (150) est atteint.** | Palier **Essentiel** = 150 contacts avec e-mail (`PLAFOND_CONTACTS_EMAIL=150`). Demandez à l'admin d'upgrader vers Pro (limite levée) ou supprimez des contacts inactifs (admin only). |
| **Comment créer un compte pour un nouvel artiste ?** | Demandez à l'administrateur : 1) fiche `/artistes/nouveau` 2) `/utilisateurs/nouveau` rôle `artiste` + champ `artiste_id` = ID fiche. |
| **Je veux donner accès à l'API à mon site web.** | Demandez à l'admin de créer une clé sur `/parametres-api` avec scopes `evenements:lecture`, `billets:ecriture` (ou selon besoin). Le secret n'est affiché **qu'une fois**. |
| **Les mails de relance ne partent pas.** | Vérifiez : 1) `BREVO_CLE_API_TRANSACTIONNEL` configurée 2) quota Brevo non épuisé (arbitré par registre via `/api/brevo/reserver-envoi`) 3) contacts ont e-mail valide + consentement. |
| **Puis-je voir les erreurs de l'application ?** | Non. La page `/erreurs` est réservée à l'équipe MIDAS (`editeur`). Vous pouvez **signaler** une erreur (bouton feedback) qui la crée en base. |
| **Comment exporter la liste des adhérents pour l'AG ?** | `/adherents` → bouton « Exporter » (CSV) → inclut statut cotisation, consentements, coordonnées. |

---

## 7. Qui appeler en cas de problème ?

| Situation | Contact / Ressource |
|-----------|---------------------|
| **Droit manquant / page inaccessible** | Administrateur de votre structure (gère les rôles via `/utilisateurs`) |
| **Problème technique** (erreur 500, migration, lenteur) | Équipe MIDAS — ticket via `/support` (vos tickets) |
| **Question facturation / palier / upgrade** | Équipe MIDAS — ticket `/support` ou mail facturation |
| **Clé API / connecteur prospection à configurer** | Administrateur (seul habilité `/parametres-api`, `/parametres-prospection`) |
| **Demande d'évolution / bug produit** | Bouton « Retour utilisateur » (bas à droite) → lu par rôle `editeur` |
| **Incident sécurité / RGPD** | `security@midaserp.com` + administrateur structure |

> **Références** : `README.md` (architecture, limites), `docs/guide-livraison-demo.md` (parcours), `AGENTS.md` (conventions).