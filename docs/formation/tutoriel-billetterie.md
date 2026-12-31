# Tutoriel : Billetterie — Vente, liste d'attente, scan et contrôle d'entrée

> **Objectif** : Vendre des billets (guichet / back-office), gérer la jauge et la liste d'attente, scanner les billets à l'entrée, suivre les ventes.

---

## Prérequis

| Élément | Détail |
|---------|--------|
| **Rôle requis** | `administrateur`, `gestionnaire` (droit `billets:ecriture` pour vendre/annuler **et scanner**) — `mc` a seulement `billets:lecture` et ne peut pas scanner |
| **Données préalables** | Un **Événement** créé (`/evenements/nouveau`) ; idéalement avec **Capacité** (jauge) renseignée pour activer l'anti-surreservation. Des **Contacts** existants (`/contacts/nouveau`) pour associer l'acheteur (optionnel). |
| **Accès** | Barre de navigation → **Billets** |

---

## Étapes pas-à-pas

### 1. Ouvrir la liste des billets
- URL : `/billets`
- Tableau : **Événement**, **Contact** (ou « — » si anonyme), **Prix**, **Source**, **Statut** (Confirmé / Liste d'attente / Annulé), **Date d'achat**, **Actions** (Éditer, Annuler, Supprimer).
- Filtres implicites : aucun (pas de pagination ni recherche — limite connue).

### 2. Vendre un billet (création manuelle back-office)
- Cliquer **Nouveau billet** (lien `/billets/nouveau`).
- Formulaire :
  | Champ | Type | Obligatoire | Notes |
  |-------|------|-------------|-------|
  | **Événement** | select | Oui | Liste des événements existants. Si l'événement a une capacité, le système vérifie la jauge en temps réel. |
  | **Contact** | select | Non | « Aucun » = billet anonyme. Liste des contacts (`/contacts`). |
  | **Prix (€)** | nombre (step 0.01, min 0) | Oui | Montant encaissé. |
  | **Source** | texte | Non | Ex. « guichet », « site web », « partenaire ». Libre. |
- Cliquer **Enregistrer**.

#### Comportement anti-surreservation (automatique, transparent)
- **Si capacité non définie** → billet **Confirmé** immédiat.
- **Si capacité définie** :
  - Places restantes > 0 → billet **Confirmé**.
  - Places restantes = 0 → billet **Liste d'attente** (rang = nb en attente + 1), statut affiché : `Liste d'attente (rang N)`.
- **Alerte gestionnaire** : au 1er billet mis en liste d'attente **OU** au franchissement du seuil 85 % de remplissage → notification push « Liste d'attente ouverte » / « Événement bientôt complet » avec lien vers l'événement.

### 3. Annuler un billet et promouvoir la liste d'attente
- Depuis la fiche billet (`/billets/[id]`) ou la liste → bouton **Annuler ce billet** (confirmation demandée).
- **Effet atomique** (transaction + verrou ligne sur l'événement) :
  1. Le billet passe en statut **Annulé** (jamais supprimé).
  2. **Si le billet était Confirmé** → le 1er billet en liste d'attente (plus petit rang) est **promu en Confirmé** (rang remis à null).
  3. Notification push « Place libérée : billet promu » envoyée au gestionnaire (URL vers le billet promu).
- Idempotent : annuler un billet déjà annulé ne fait rien.

### 4. Scanner les billets à l'entrée (contrôle d'accès)
- URL : `/billets/scan` (accessible depuis la barre de navigation ou palette commande → « Scan billets »).
- **Prérequis navigateur** : autorisation caméra (seule route autorisée par `next.config.ts` : `camera` directive).
- Interface : lecteur QR code continu.
- **Logique de scan** :
  - 1er scan réussi → champ `scanneLe` (horodatage) + `scannePar` (votre user ID) renseignés **une seule fois**.
  - Scans suivants → billet déjà scanné, refus affiché.
  - Billet en liste d'attente ou annulé → refus.
- **Rôle requis** : droit `billets:ecriture` (`administrateur`, `gestionnaire`) — `mc` n'a que `billets:lecture` et ne peut pas scanner.

### 5. Suivre les ventes (reporting)
- Liste `/billets` → filtre mental par événement (pas de filtre UI natif).
- Pour un événement complet : nombre de **Confirmés** = places vendues ; nombre **Liste d'attente** = demande non satisfaite.
- KPI sur `/pilotage` : événement à venir, statut diffusion, mais pas de KPI billetterie direct (à construire via mouvements/paiements).

---

## Tableau de correspondance écran / action

| Écran (URL) | Action principale | Rôle minimal | API appelée |
|-------------|-------------------|--------------|-------------|
| `/billets` | Lister, accéder fiche | `billets:lecture` | `GET /api/billets` |
| `/billets/nouveau` | Créer (vente guichet) | `billets:ecriture` | `POST /api/billets` → `reserverBilletAvecGestionCapacite` |
| `/billets/[id]` | Voir, modifier, annuler | `billets:ecriture` (annuler) | `PATCH /api/billets/[id]` / `POST /api/billets/[id]/annuler` |
| `/billets/scan` | Scanner QR (caméra) | `billets:ecriture` (`administrateur`, `gestionnaire`) | `POST /api/billets/[id]/scan` (interne) |

---

## Résultat attendu

- Billet créé avec statut correct (Confirmé / Liste d'attente) selon jauge.
- Annulation libère une place → promotion automatique du 1er en attente.
- Scan entrée : un billet = un passage, horodaté, tracé.
- Notifications push aux gestionnaires aux moments clés (liste d'attente ouverte, promotion).

---

## Erreurs courantes + solutions

| Symptôme | Cause probable | Solution |
|----------|----------------|----------|
| « Impossible d'enregistrer le billet » (400) | Événement introuvable OU prix invalide | Vérifier que l'événement existe ; prix ≥ 0, step 0.01. |
| Billet créé en « Liste d'attente » alors qu'il reste des places | Concurrence : deux ventes simultanées | Le verrou `FOR UPDATE` sur l'événement sérialise ; rafraîchir la liste. |
| Scan ne fonctionne pas | Caméra non autorisée / HTTPS requis | Autoriser la caméra sur le domaine ; `/billets/scan` exige HTTPS en prod. |
| Annulation ne promeut personne | Billet annulé était déjà en liste d'attente OU pas de suivant | Seul un billet **Confirmé** libère une place. Vérifier `rangListeAttente` du suivant. |
| Notification non reçue | Push non configuré (VAPID) ou navigateur bloqué | Vérifier `NEXT_PUBLIC_VAPID_CLE_PUBLIQUE` + abonnement push dans `/notifications`. |

---

## Pour aller plus loin

- **Billetterie publique en ligne (Stripe Checkout)** : **implémentée** — routes `/api/public/billetterie/[evenementId]/checkout` + `/api/public/dons/checkout` (pattern cotisations, carte+SEPA, anti-surréservation atomique, webhook étendu, 503 si Stripe absent). **Avertissement** : clés réelles non testées — vérifier en mode test Stripe avant prod.
- **Source de vente** : utiliser le champ `source` de façon cohérente (« guichet », « web », « partenaire », « reservation ») pour analyser les canaux.
- **Export comptable** : les billets vendus génèrent des mouvements de trésorerie (via `/paiements` ou `/mouvements`) pour l'export FEC.
- **Espace artiste** : l'artiste voit ses propres billets vendus (liés à ses événements) dans `/mes-paiements` (lecture seule).