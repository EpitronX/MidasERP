# Tutoriel : Adhésion et cotisation — Inscrire un adhérent, générer la cotisation, suivre les paiements

> **Objectif** : Créer un adhérent (liaison Contact), émettre sa cotisation annuelle, générer un lien de paiement Stripe, suivre l'encaissement.

---

## Prérequis

| Élément | Détail |
|---------|--------|
| **Rôle requis** | `administrateur` ou `gestionnaire` (droits `adherents:ecriture`, `cotisations:ecriture`, `adherents:lecture` pour la liste des adhérents dans le formulaire cotisation) |
| **Données préalables** | Un **Contact** existant (`/contacts/nouveau`) — nom, email, téléphone, adresse. Pour le paiement en ligne : `STRIPE_SECRET_KEY` configurée + webhook `/api/stripe/webhook` actif. |
| **Accès** | Barre de navigation → **Adhérents** puis **Cotisations** |

---

## Étapes pas-à-pas

### 1. Créer le contact (si inexistant)
- URL : `/contacts/nouveau`
- Champs : **Nom**, **Email**, **Téléphone**, **Adresse**, **SIRET** (optionnel, tiers), **TVA intra** (calculée depuis SIREN), **Accepte emails** (case, décochée par défaut — RGPD), **Langue** (FR/EN/DE… pour documents).
- Enregistrer → Contact créé avec UUID.

### 2. Créer l'adhérent (`/adherents/nouveau`)
- Cliquer **Nouvel adhérent**.
- Formulaire :
  | Champ | Type | Obligatoire | Notes |
  |-------|------|-------------|-------|
  | **Contact** | select | Oui | Liste des contacts. Un contact = un adhérent max (liaison 1:1). |
  | **Date d'adhésion** | date (AAAA-MM-JJ) | Oui | Date de début de l'adhésion. |
  | **Alerte** | case | Non | Si cochée → l'adhérent apparaît dans les alertes (relances, tableau de bord). |
- Cliquer **Enregistrer** → redirection vers `/adherents`.

> **Règle** : un contact ne peut être lié qu'à un seul adhérent. La liste du select exclut les contacts déjà adhérents.

### 3. Créer la cotisation (`/cotisations/nouveau`)
- Barre de navigation → **Cotisations** → **Nouvelle cotisation**.
- Formulaire :
  | Champ | Type | Obligatoire | Notes |
  |-------|------|-------------|-------|
  | **Adhérent** | select | Oui | Liste : « Nom (contact) » — issus de la table `adherents` (jointure `contacts.nom`). |
  | **Année** | nombre | Oui | Par défaut : année courante. Ex. `2026`. |
  | **Montant (€)** | nombre (step 0.01, min 0) | Oui | Montant de la cotisation pour l'année. |
  | **Date de paiement** | date | Non | Laisser vide = cotisation en attente. Renseignée à l'encaissement (manuel ou via webhook Stripe). |
- Cliquer **Enregistrer** → redirection vers `/cotisations`.

### 4. Générer / envoyer le lien de paiement Stripe (cotisation)
- Depuis la fiche cotisation (`/cotisations/[id]`) → section **Lien de paiement**.
- Bouton **Générer le lien** → appelle `POST /api/cotisations/[id]/lien-paiement`.
- **Résultat** : une **URL Stripe Checkout** (session `mode: payment`, montant = cotisation.montant, metadata `cotisationId`).
- Partager l'URL à l'adhérent (email, courrier, QR code).
- **Webhook Stripe** (`checkout.session.completed`) : met à jour `cotisation.datePaiement` = date du jour, statut implicite « payé » (presence de datePaiement).

> **Note** : le lien de paiement est **à usage unique** (session Stripe). Si l'adhérent paie, la cotisation est marquée payée. Pour un nouveau paiement (année suivante), créer une nouvelle cotisation.

### 5. Suivre les cotisations (tableau de bord & liste)
- **Liste `/cotisations`** : colonnes → Adhérent, Année, Montant, Date paiement (vide = en attente), Actions.
- **Filtre mental** : pas de filtre UI natif (limite connue).
- **Tableau de bord `/pilotage`** (section Membres) :
  - **Adhérents enregistrés** (total)
  - **Nouvelles adhésions [année courante]**
  - **Cotisations encaissées [année courante]** (somme des montants avec `datePaiement` renseignée)
  - **Cotisations [année courante] en attente** (nb lignes sans `datePaiement`)

### 6. Relances manuelles
- Pas de relance automatique (pas de cron email).
- Utiliser la liste `/cotisations` → repérer lignes sans `datePaiement` → contacter l'adhérent (email depuis fiche Contact) → renvoyer lien de paiement si expiré.

---

## Tableau de correspondance écran / action

| Écran (URL) | Action principale | Rôle minimal | API appelée |
|-------------|-------------------|--------------|-------------|
| `/adherents` | Lister adhérents | `adherents:lecture` | `GET /api/adherents` |
| `/adherents/nouveau` | Créer adhérent | `adherents:ecriture` | `POST /api/adherents` |
| `/adherents/[id]` | Voir, modifier, supprimer | `adherents:ecriture` | `PATCH/DELETE /api/adherents/[id]` |
| `/cotisations` | Lister cotisations | `cotisations:lecture` | `GET /api/cotisations` |
| `/cotisations/nouveau` | Créer cotisation | `cotisations:ecriture` + `adherents:lecture` | `POST /api/cotisations` |
| `/cotisations/[id]` | Voir, modifier, lien paiement, supprimer | `cotisations:ecriture` | `PATCH/DELETE /api/cotisations/[id]`, `POST /api/cotisations/[id]/lien-paiement` |

---

## Résultat attendu

- Adhérent créé, lié à un contact unique.
- Cotisation annuelle enregistrée avec montant et année.
- Lien Stripe Checkout généré, envoyable à l'adhérent.
- Après paiement : `datePaiement` renseignée automatiquement via webhook → cotisation apparaît « encaissée » dans `/pilotage` et liste.
- Aucune facture PDF générée automatiquement (voir module Documents pour émettre une attestation/facture).

---

## Erreurs courantes + solutions

| Symptôme | Cause probable | Solution |
|----------|----------------|----------|
| « Impossible d'enregistrer l'adhérent » | Contact déjà lié à un adhérent | Un contact = un adhérent max. Choisir un autre contact ou dissocier l'existant (supprimer l'ancien adhérent). |
| « Impossible d'enregistrer la cotisation » | Adhérent introuvable OU année invalide | Vérifier que l'adhérent existe ; année = nombre 4 chiffres (ex. 2026). |
| Lien de paiement non généré / erreur 500 | `STRIPE_SECRET_KEY` absente ou webhook non configuré | Vérifier `.env` : `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` ; webhook Stripe pointant vers `https://<domaine>/api/stripe/webhook` avec événement `checkout.session.completed`. |
| Paiement effectué mais `datePaiement` non mise à jour | Webhook non reçu (signature invalide, URL inaccessible) | Vérifier logs Stripe (Dashboard → Webhooks) ; `STRIPE_WEBHOOK_SECRET` doit correspondre. |
| Cotisation apparaît en double | Création manuelle + webhook créant une 2e ligne | Le webhook ne crée **pas** de cotisation ; il met à jour `datePaiement` de la ligne existante (identifiée par `metadata.cotisationId`). |

---

## Pour aller plus loin

- **Attestation / reçu fiscal** : créer un **Document** (`/documents/nouveau`) de type « Attestation » ou « Facture », joindre le PDF généré hors ERP (ou via module futur), lier à l'adhérent via contact.
- **Renouvellement annuel** : créer une nouvelle cotisation pour l'année N+1 (bouton « Dupliquer » absent — recréer manuellement ou script futur).
- **Export comptable** : les cotisations payées alimentent les mouvements de trésorerie → `/export-fec`.
- **Plafond contacts Essentiel** : palier « Découverte/Essentiel » limité à 150 contacts avec email (`PLAFOND_CONTACTS_EMAIL=150`). Au-delà → message d'upgrade, pas de file d'attente.
- **RGPD** : anonymisation contact possible (`/api/contacts/[id]/anonymiser`) — efface nom, email, téléphone, adresse ; liaisons adhérent/cotisation/billets/paiements conservées (clé étrangère uniquement).
- **Checkout Stripe billets + dons** : routes publiques `/api/public/billetterie/[evenementId]/checkout` + `/api/public/dons/checkout` (pattern cotisations, carte+SEPA, anti-surréservation atomique, webhook étendu, 503 si Stripe absent). **Avertissement** : clés réelles non testées.