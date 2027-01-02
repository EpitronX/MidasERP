# Tutoriel : Créer et gérer un événement

> **Objectif** : Créer un événement complet (dates, lieu, artistes, jauge billetterie, diffusion) et le publier sur la vitrine publique.

---

## Prérequis

| Élément | Détail |
|---------|--------|
| **Rôle requis** | `administrateur` ou `gestionnaire` (droit `evenements:ecriture` dans la MATRICE) |
| **Données préalables** | Au moins un **Lieu** créé (`/lieux/nouveau`) ; artistes existants si affectation souhaitée (`/artistes/nouveau`) |
| **Accès** | Connecté à l'ERP, barre de navigation → **Événements** |

---

## Étapes pas-à-pas

### 1. Ouvrir la liste des événements
- URL : `/evenements`
- Tableau affichant : **Nom**, **Date**, **Lieu**, **Statut**, **Jauge** (capacité), **Diffusion** (badge coloré), **Actions** (Éditer, Billetterie, Diffusion, Supprimer).

### 2. Créer l'événement
- Cliquer **Nouvel événement** (lien `/evenements/nouveau`).
- Remplir le formulaire :
  | Champ | Type | Obligatoire | Notes |
  |-------|------|-------------|-------|
  | **Nom** | texte | Oui | Ex. « Festival Jazz Été 2026 » |
  | **Date** | date (AAAA-MM-JJ) | Oui | Date unique de l'événement |
  | **Capacité (jauge, optionnel)** | nombre entier ≥ 1 | Non | Si renseigné → active l'anti-surreservation (liste d'attente au-delà). Laisser vide = pas de limite. |
- Cliquer **Créer** → redirection vers la fiche de l'événement (`/evenements/[id]`).

### 3. Compléter la fiche événement (`/evenements/[id]`)
Onglets / sections visibles selon les droits :

| Section | Action | Champs clés |
|---------|--------|-------------|
| **Informations générales** | Modifier | Nom, Date, **Statut** (Prévu / Confirmé / Annulé / Terminé), **Communication lancée** (case), **Forcer cette valeur** (case — fige l'indicateur de diffusion à « N/A ») |
| **Lieu** | Sélectionner | Liste déroulante des lieux existants (créés via `/lieux/nouveau`) |
| **Artistes** | Ajouter / Retirer | Recherche par nom, sélection multiple. Lie l'artiste à l'événement (visible dans son espace `/mes-evenements`). |
| **Billetterie** | Voir / Configurer | Lien vers `/billets?evenementId=...` ; si jauge définie, la billetterie applique automatiquement la liste d'attente (seuil 85 % → alerte « envisager nouvelle date »). |
| **Diffusion** | Suivre | Badge coloré (Complète / En cours / À commencer / En retard), checklist par plateforme (HelloAsso, Google Calendar, OpenAgenda, JDS, Infolocale, COZE, Linktree + Presse/Affichage optionnels). Clic sur le badge = ouverture fiche diffusion. |
| **Budget / Financements / Échéances** | Liaison | Onglets séparés pour rattacher lignes budgétaires, demandes de subvention, échéances de paiement. |

> **Astuce** : Le statut « Confirmé » + case « Communication lancée » non cochée → l'indicateur de diffusion passe automatiquement à « Complète » quand toutes les plateformes obligatoires sont cochées.

### 4. Publier sur la vitrine (optionnel)
- Si l'option **Portfolio vitrine** est active (palier Pro/Custom ou réglage local `VITRINE_PORTFOLIO_ACTIVE`) :
  - L'événement apparaît automatiquement sur `/vitrine/evenements` **sauf** s'il est `archive: true` ou `statut: "annule"`.
  - Seuls le **nom**, la **date**, le **lieu** (nom + ville) sont publics — jamais le budget, les artistes, ni les champs internes.

---

## Résultat attendu

- L'événement est listé dans `/evenements` avec son statut, sa jauge et son indicateur de diffusion.
- Si jauge définie : toute vente de billet au-delà de la capacité bascule en **Liste d'attente** (rang automatique) et déclenche une notification « Liste d'attente ouverte » aux gestionnaires.
- Si Portfolio vitrine actif : visible publiquement sur `https://<sous-domaine>.midaserp.com/vitrine/evenements`.

---

## Erreurs courantes + solutions

| Symptôme | Cause probable | Solution |
|----------|----------------|----------|
| « Impossible de créer l'événement » (400) | Champ `date` invalide ou absent | Vérifier le format AAAA-MM-JJ ; la date est requise. |
| L'événement n'apparaît pas sur `/vitrine/evenements` | Portfolio non actif OU événement archivé/annulé | Vérifier `portfolioActif()` (option payante) et `archive: false`, `statut !== "annule"`. |
| Alerte de remplissage non reçue | Seuil 85 % non franchi OU pas de capacité définie | L'alerte ne se déclenche qu'au franchissement du seuil (ou 1re mise en liste d'attente). |
| Impossible d'associer un artiste | Artiste non créé | Créer l'artiste d'abord via `/artistes/nouveau`. |

---

## Pour aller plus loin

- **Diffusion** : `/evenements/[id]` → section « Diffusion » → cocher plateformes, ajouter URL, dates faites. Voir indicateur sur `/pilotage` (bloc « Diffusion des prochaines dates »).
- **Billetterie publique** : lien Stripe Checkout (en développement) → page `/billetterie/[evenementId]` pour vente en ligne.
- **Espace artiste** : l'artiste concerné voit ses dates dans `/mes-evenements` (lecture seule).
- **Export FEC** : mouvements liés à l'événement via `/export-fec`.