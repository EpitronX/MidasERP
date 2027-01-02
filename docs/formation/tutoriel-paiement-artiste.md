# Tutoriel : Paiement artiste — Enregistrer un cachet, suivre les factures, verser le paiement

> **Objectif** : Créer un paiement artiste (cachet, frais, droits d'auteur), lier à un événement, suivre la réception de la facture et le versement effectif.

---

## Prérequis

| Élément | Détail |
|---------|--------|
| **Rôle requis** | `administrateur` ou `gestionnaire` (droit `paiements:ecriture` ; `pilotage` est lecture seule) |
| **Données préalables** | **Événement** existant (`/evenements`) ; **Artiste** existant (`/artistes/nouveau`) — nom, email, téléphone, statut social, justificatif, langue préférée. |
| **Accès** | Barre de navigation → **Paiements** |

---

## Étapes pas-à-pas

### 1. Ouvrir la liste des paiements
- URL : `/paiements`
- Tableau : **Événement**, **Artiste**, **Rôle**, **Montant saisi (€)**, **Facture reçue**, **Référence facture**, **Date versement**, **Actions** (Éditer, Supprimer).
- Pas de filtre UI natif (limite connue).

### 2. Créer un paiement artiste (`/paiements/nouveau`)
- Cliquer **Nouveau paiement**.
- Formulaire :
  | Champ | Type | Obligatoire | Notes |
  |-------|------|-------------|-------|
  | **Événement** | select | Non | Lien optionnel. Si renseigné, le paiement apparaît dans le suivi financier de l'événement. |
  | **Artiste** | select | Non | Liste des artistes. Si renseigné, visible dans l'espace artiste `/mes-paiements` (lecture seule). |
  | **Rôle** | texte | Non | Ex. « Musicien », « Technicien », « Auteur », « Cachet principal ». Libre. |
  | **Montant saisi (€)** | nombre (step 0.01) | **Oui** | Montant brut à payer. Devise par défaut EUR (multi-devises possible via `devise` + `tauxChange`). |
  | **Référence facture** | texte | Non | Numéro de facture fournie par l'artiste. |
  | **Facture reçue** | case | Non | Cochez quand la facture est physiquement reçue (contrôle interne). |
  | **Date de versement** | date | Non | Date effective du virement / chèque. Laisser vide = en attente de paiement. |
- Cliquer **Enregistrer** → redirection vers `/paiements`.

> **Multi-devises** (optionnel) : si l'artiste est payé en devise ≠ EUR, renseigner `devise` (ISO 4217) et le système applique le `tauxChange` à la date d'effet la plus proche (table `taux_change`, jamais recalculé rétroactivement).

### 3. Suivre le cycle de vie du paiement
| Étape | Action | Champ mis à jour |
|-------|--------|------------------|
| **Création** | Paiement enregistré, montant saisi | `montantSaisi`, `factureRecue: false`, `dateVersement: null` |
| **Facture reçue** | Ouvrir fiche `/paiements/[id]` → cocher « Facture reçue » + saisir « Référence facture » | `factureRecue: true`, `referenceFacture` |
| **Versement effectué** | Saisir la date de virement/chèque | `dateVersement` (AAAA-MM-JJ) |
| **Clôture** | Les 3 champs ci-dessus renseignés | Paiement considéré « soldé » |

- **KPI `/pilotage`** (section Trésorerie) :
  - **Paiements artistes en attente** = nb lignes sans `dateVersement`
  - **Montant total en attente** = somme `montantCalcule` (ou `montantSaisi` si pas de calcul) des lignes sans `dateVersement`

### 4. Espace artiste (libre-service, lecture seule)
- Si `utilisateurs.artiste_id` renseigné (par un administrateur dans `/utilisateurs`) :
  - L'artiste connecté (rôle `artiste`) voit **ses** paiements dans `/mes-paiements` (filtrés par `paiements.artiste_id = son_artiste_id`).
  - Colonnes : Événement, Rôle, Montant saisi, Facture reçue, Date versement.
  - **Aucune action possible** (lecture seule). Barre de navigation artiste : « Mes dates », « Mes paiements », « Mes documents » uniquement.

### 5. Liaison avec la comptabilité (mouvements / export FEC)
- Le paiement artiste **ne crée pas** automatiquement un mouvement de trésorerie.
- Pour l'export FEC (`/export-fec`) : créer manuellement un **Mouvement** (`/mouvements/nouveau`) de sens « sortie », poste « Cachets artistes », montant = `montantSaisi`, compte métier (ex. `627100` Honoraires), compte trésorerie (ex. `512000` Banque), `pieceDate` = `dateVersement`.
- Alternative : utiliser le module **Échéances** (`/echeances`) pour planifier le versement récurrent.

---

## Tableau de correspondance écran / action

| Écran (URL) | Action principale | Rôle minimal | API appelée |
|-------------|-------------------|--------------|-------------|
| `/paiements` | Lister paiements | `paiements:lecture` | `GET /api/paiements` |
| `/paiements/nouveau` | Créer paiement | `paiements:ecriture` | `POST /api/paiements` |
| `/paiements/[id]` | Voir, modifier, supprimer | `paiements:ecriture` | `PATCH/DELETE /api/paiements/[id]` |
| `/mes-paiements` (artiste) | Voir ses paiements | `artiste` (scopé) | `GET /api/moi/paiements` |

---

## Résultat attendu

- Paiement créé avec montant, artiste, événement, rôle.
- Cycle suivi : facture reçue → versement daté.
- Visible dans `/pilotage` (trésorerie : montants en attente).
- Artiste concerné voit son paiement dans `/mes-paiements` (si compte lié).
- Export FEC possible via création mouvement manuel ou échéance.

---

## Erreurs courantes + solutions

| Symptôme | Cause probable | Solution |
|----------|----------------|----------|
| « Impossible d'enregistrer le paiement » | Montant saisi vide ou invalide | `montantSaisi` requis, nombre ≥ 0, step 0.01. |
| Artiste ne voit pas son paiement dans `/mes-paiements` | `utilisateurs.artiste_id` non renseigné OU `paiements.artiste_id` différent | Dans `/utilisateurs/[id]` (admin), lier le compte utilisateur rôle `artiste` à la fiche Artiste correspondante. |
| Montant en devise étrangère non converti | `devise` renseignée mais pas de `tauxChange` à la date | Créer un taux de change (`/taux-change` — table `taux_change`) avec `dateEffet` ≤ date du paiement. |
| Paiement apparaît en double | Création manuelle + import bancaire non rapproché | Rapprocher la ligne de relevé bancaire (`/releves-bancaires`) vers ce paiement (champ `paiementId` futur) ou marquer « ignorée ». |

---

## Pour aller plus loin

- **Factures fournisseurs / avoirs** : pas de module factures émises/recues complet (PR #22 non fusionné). Workaround : créer un **Document** type « Facture » (`/documents/nouveau`) joint au paiement.
- **Rapprochement bancaire** : importer relevé CSV/OFX (`/releves-bancaires/nouveau`) → proposition auto par montant exact → confirmer manuellement → ligne marquée `rapprochee` + lien vers paiement/cotisation/don.
- **Budget prévisionnel** : rattacher le paiement à une ligne **Budget** (`/budget`) pour suivi réel vs prévisionnel.
- **Échéances récurrentes** : pour des cachets mensuels, créer une **Échéance** (`/echeances/nouveau`) sens « sortie », récurrence « mensuel », alerte J-7 → apparaît dans `/pilotage` (jauge de réserve).
- **Signature électronique** : si contrat artiste à signer, créer un **Document** type « Contrat » → `/documents/[id]` → onglet « Signature » → UniversalSign (optionnel, clé API requise).
- **API publique** : scope `paiements:lecture` / `paiements:ecriture` **non exposé** en v1 (voir `src/lib/api-publique-scopes.ts`) — intégration tierce future uniquement.