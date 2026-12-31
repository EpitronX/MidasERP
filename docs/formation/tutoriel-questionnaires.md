# Tutoriel : Questionnaires — Créer, diffuser, analyser (éditeur type Google Forms)

> **Objectif** : Construire un questionnaire (modèles « Satisfaction » / « Inscription » ou vierge), le publier avec ou sans accès public, collecter les réponses, consulter les statistiques.

---

## Prérequis

| Élément | Détail |
|---------|--------|
| **Rôle requis** | `administrateur` ou `gestionnaire` (création/édition : `questionnaires:ecriture`) ; `mc` (lecture seule : `questionnaires:lecture`) ; `pilotage` (statistiques seulement : `questionnaires:lecture` + rôle dédié). |
| **Accès public** | Optionnel, par questionnaire (`accesPublic: true` + `statut: "publie"`). |
| **Accès** | Barre de navigation → **Questionnaires** |

---

## Étapes pas-à-pas

### 1. Créer un questionnaire — `/questionnaires/nouveau`
- Cliquer **Nouveau questionnaire**.
- Formulaire :
  | Champ | Type | Obligatoire | Notes |
  |-------|------|-------------|-------|
  | **Titre** | texte | Oui | Ex. « Satisfaction Festival Jazz 2026 ». |
  | **Description** | textarea | Non | Texte affiché en introduction au répondant. |
  | **Modèle de départ** | radio | Non | **Vierge** (défaut) — ou choisir un modèle prédéfini : |
  | | | | • **Gestionnaire de satisfaction** (après événement) — questions types : note globale, points forts/faibles, recommandation (NPS), commentaire libre. |
  | | | | • **Inscription / pré-inscription** — nom, email, téléphone, nombre de places, commentaires. |
  | | | | Les modèles pré-remplissent les questions (modifiables ensuite comme n'importe quelle question). |
- Cliquer **Créer** → redirection vers l'éditeur `/questionnaires/[id]`.

### 2. Éditer le questionnaire — `/questionnaires/[id]` (Builder)
L'éditeur a deux sections : **Paramètres** et **Questions**.

#### Section Paramètres
| Réglage | Type | Effet |
|---------|------|-------|
| **Statut** | select | `brouillon` (défaut, invisible public) / `publie` (accessible selon `accesPublic`) / `archive` (figé, plus modifiable). |
| **Accès public** | case | Si cochée + statut `publie` → questionnaire joignable **sans connexion** sur `/repondre/[id]` (comme la vitrine). Si décochée → réservé aux comptes internes (lien partagé par email). |
| **Modèle** | affichage | Rappel du modèle d'origine (non modifiable). |
- Bouton **Enregistrer les paramètres** → `PATCH /api/questionnaires/[id]`.
- Si `publie` + `accesPublic` → affiche **Lien de réponse à partager** : `https://<domaine>/repondre/[id]`.

#### Section Questions (liste réordonnable, ajout/suppression)
- Bouton **Ajouter une question** → crée une question `texte_court` « Nouvelle question » à la fin.
- Pour chaque question (fieldset) :
  | Champ | Type | Notes |
  |-------|------|-------|
  | **Libellé** | texte | Intitulé affiché au répondant. |
  | **Type** | select | `texte_court` / `texte_long` / `choix_unique` / `choix_multiple` / `echelle` / `date` / `email`. |
  | **Options** (si choix_unique, choix_multiple, echelle) | textarea | Une option par ligne. **Échelle** : exactement 2 lignes = bornes min/max (ex. `1` puis `5`). |
  | **Obligatoire** | case | Si cochée, le répondant ne peut pas soumettre sans répondre. |
  | **Supprimer** | bouton | Confirmation demandée. |
- **Sauvegarde automatique** : chaque modification (libellé, type, options, obligatoire, ordre par drag-drop non implémenté — ordre = index dans la liste) appelle `PATCH /api/questionnaires/[id]/questions/[questionId]`.

### 3. Diffuser le questionnaire
| Mode | Condition | URL à partager |
|------|-----------|----------------|
| **Interne** (comptes ERP) | Statut `publie`, `accesPublic: false` | Lien direct `/questionnaires/[id]` (nécessite connexion + droit `questionnaires:lecture`). |
| **Public** (sans connexion) | Statut `publie`, `accesPublic: true` | `/repondre/[id]` (accessible à tous, badge MIDAS ERP en pied). |
| **Brouillon** | Statut `brouillon` | Inaccessible (404 public, visible seulement dans la liste admin). |

> **Astuce** : pour un questionnaire post-événement, créer le questionnaire **avant** l'événement, le laisser en `brouillon`, puis passer `publie` + `accesPublic` le jour J. Le lien `/repondre/[id]` peut être inclus dans un email de relance (envoi manuel ou futur module newsletter).

### 4. Répondre (côté répondant) — `/repondre/[id]`
- Page publique, sans connexion (si `publie` + `accesPublic`).
- Formulaire généré dynamiquement selon les types :
  - `texte_court` / `email` → `<input>` (email validé navigateur).
  - `texte_long` → `<textarea>`.
  - `date` → `<input type="date">`.
  - `choix_unique` → radios (une seule réponse).
  - `choix_multiple` → checkboxes (plusieurs réponses).
  - `echelle` → radios de `min` à `max` (ex. 1 à 5).
- Champs facultatifs en bas : **Votre nom**, **Votre e-mail** (demandés une seule fois par soumission, anonymes par défaut).
- Bouton **Envoyer** → `POST /api/questionnaires/[id]/reponses` → message « Merci, votre réponse a bien été enregistrée. ».

### 5. Consulter les statistiques — `/questionnaires/[id]/statistiques`
- Accessible : `administrateur`, `gestionnaire`, `mc` (depuis l'éditeur : lien « Voir les statistiques ») + **rôle `pilotage`** (lecture seule stats, aucun autre accès ERP).
- Affichage :
  - **Nombre total de réponses**.
  - Pour chaque question à **choix** (`choix_unique`, `choix_multiple`, `echelle`) :
    - Décompte par option (valeur + nombre).
    - Barre de proportion visuelle (% du total).
    - **Moyenne** (pour échelle) affichée : ex. « Moyenne : 4.2 ».
  - Pour chaque question **texte** (`texte_court`, `texte_long`, `email`, `date`) :
    - Liste brute des réponses (une par ligne).
- **RGPD** : jamais de croisement « coordonnées répondant × réponses » — nom/email facultatifs, non liés aux réponses dans l'affichage stats.

---

## Tableau de correspondance écran / action

| Écran (URL) | Action principale | Rôle minimal | Public / Privé |
|-------------|-------------------|--------------|----------------|
| `/questionnaires` | Lister, créer | `questionnaires:lecture` / `ecriture` | Privé |
| `/questionnaires/nouveau` | Créer (titre, description, modèle) | `questionnaires:ecriture` | Privé |
| `/questionnaires/[id]` | Éditeur (paramètres + questions) | `questionnaires:ecriture` | Privé |
| `/questionnaires/[id]/statistiques` | Voir stats (décomptes, moyennes, réponses texte) | `questionnaires:lecture` + `pilotage` | Privé |
| `/repondre/[id]` | Répondre au questionnaire | — | **Public** (si `publie` + `accesPublic`) |

---

## Résultat attendu

- Questionnaire créé avec questions typées, options, obligatoires.
- Modèle « Satisfaction » ou « Inscription » pré-rempli, adaptable.
- Diffusion publique via lien `/repondre/[id]` (sans connexion) ou interne.
- Réponses collectées, consultables en stats agrégées (choix) ou brutes (texte).
- Rôle `pilotage` accède **uniquement** aux stats (tableau de bord direction).

---

## Erreurs courantes + solutions

| Symptôme | Cause probable | Solution |
|----------|----------------|----------|
| « Impossible de créer le questionnaire » | Titre vide | Titre requis. |
| Questionnaire public inaccessible (404) | Statut ≠ `publie` OU `accesPublic: false` | Passer statut à `publie` **ET** cocher « Accès public ». |
| Questions non sauvegardées | Appel API échoué (réseau, validation) | Vérifier console navigateur ; chaque champ modifié déclenche un `PATCH` — rafraîchir la page si désynchronisé. |
| Échelle ne s'affiche pas correctement | Options mal formatées | **Exactly 2 lignes** : borne min puis borne max (ex. `1` + `5`). Pas de texte, juste nombres. |
| Stats vides | Aucune réponse soumise | Vérifier que le lien `/repondre/[id]` a été partagé et que le questionnaire est `publie` + `accesPublic`. |
| Rôle `pilotage` ne voit pas le lien « Statistiques » | Normal : `pilotage` n'a pas accès à `/questionnaires` (liste) | Donner l'URL directe `/questionnaires/[id]/statistiques` ou ajouter un raccourci dans `/pilotage` (futur). |

---

## Pour aller plus loin

- **Modèles personnalisés** : pas d'interface pour créer ses propres modèles (futur : table `modeles_questionnaires` ou JSON dans `src/lib/modeles-questionnaires.ts`).
- **Logique conditionnelle** (afficher question si réponse précédente = X) : non supporté (volontairement simple).
- **Export réponses** : pas de bouton « Exporter CSV » (futur : `GET /api/questionnaires/[id]/reponses?format=csv`).
- **Notifications** : pas d'alerte automatique à la nouvelle réponse (futur : push/webhook).
- **Intégration événement** : lier un questionnaire à un événement (champ `evenementId` futur sur `questionnaires`) pour relance auto post-événement.
- **API publique** : scope `questionnaires:lecture` **non exposé** en v1 — lecture stats réservée aux rôles internes.