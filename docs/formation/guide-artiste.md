# Guide de formation — Rôle Artiste (Espace libre-service)

> **Version** : 1.0 (31/12/2026) — Basé sur `src/lib/autorisation.ts` (MATRICE : **aucun droit table-wide**), `src/components/barre-navigation.tsx` (SECTIONS_ARTISTE), et les routes `/api/moi/*`. Ce guide décrit l'expérience **scopée par ligne** d'un artiste — lecture seule de SES propres données.

---

## 1. Vous êtes Artiste — profil et périmètre

| Aspect | Détail |
|--------|--------|
| **Rôle technique** | `artiste` (valeur exacte en base `utilisateurs.role`) |
| **Périmètre** | **Zéro droit table-wide** dans la MATRICE (`src/lib/autorisation.ts` lignes 129–142 : `artiste` absent de toutes les tables métier). Accès **uniquement via 3 routes dédiées** scopées par `utilisateurs.artiste_id` → jointure sur vos données. |
| **Navigation** | Barre **minimale** : 3 liens seulement — « Mes dates » (`/mes-evenements`), « Mes paiements » (`/mes-paiements`), « Mes documents » (`/mes-documents`). + « Modules » (`/modules-actifs`) si conteneur client. + « Notifications » (mentions Chatter si on vous `@mentionne`). **Pas de** : Tableau de bord, Événements, Lieux, Contacts, Billets, Paiements, Mouvements, Adhérents, Budget, Documents (GED globale), Questionnaires, Administration, etc. |
| **Liaison compte ↔ fiche** | L'administrateur crée : 1) fiche dans `/artistes` (bio, cachet, contact) 2) compte `/utilisateurs/nouveau` rôle `artiste` + champ `artiste_id` = ID de la fiche. Sans cette liaison → **403** sur vos 3 pages. |
| **Session** | Cookie `session` (HMAC, 12 h). Déconnexion bouton bas barre latérale. |
| **Création** | **Uniquement par administrateur** via `/utilisateurs/nouveau` (rôle `artiste` + `artiste_id` renseigné). Pas d'auto-inscription. |

> **Concept clé** : Vous ne voyez **que vos données** (événements où vous jouez, paiements qui vous concernent, documents vous concernant). L'isolation se fait **au niveau base** (jointure `evenements_artistes` / `paiements.artiste_id` / `documents.artiste_id`), pas par filtre applicatif.

---

## 2. Connexion et première prise en main

1. Ouvrez `https://<sous-domaine>.midaserp.com`.
2. Page `/login` : e-mail + mot de passe fournis par l'administrateur de la structure.
3. Arrivée sur `/mes-evenements` (premier lien de votre barre).
4. **Barre de navigation** : 3 onglets + « Modules » + « Notifications ». C'est **tout**.
5. **Notifications** (cloche) : seulement les **mentions** `@VotreNom` dans le Chatter (push direct, non désactivable).
6. **Déconnexion** : bouton bas de barre latérale.

> **Premier réflexe** : Si une page affiche « Non autorisé » (403) ou liste vide → signalez à l'admin : votre `artiste_id` n'est peut-être pas renseigné sur votre compte utilisateur.

---

## 3. Vos 3 pages (et Modules) — à quoi elles servent & actions

| Page (URL) | Source de données | Contenu affiché | Actions possibles | Pièges fréquents |
|------------|-------------------|-----------------|-------------------|-----------------|
| **Mes dates** (`/mes-evenements`) | `GET /api/moi/evenements` → jointure `evenements_artistes` + `evenements` | Liste de **vos** événements : titre, dates, lieu, statut (brouillon/publié/annulé/archivé), billetterie (si publiée), cachet prévu | **Lecture seule** — clic → fiche détail (même vue que `/evenements/[id]` mais en lecture seule) | Événements **annulés/archivés** n'apparaissent pas (filtrés). Si vide → vous n'êtes lié à aucun événement dans `evenements_artistes`. |
| **Mes paiements** (`/mes-paiements`) | `GET /api/moi/paiements` → filtre `paiements.artiste_id = votre_id` | Liste de **vos** paiements : date, montant, libellé, statut (payé/partiel/impayé), événement lié, mode (espèces, chèque, virement, Stripe) | **Lecture seule** — pas d'émission, pas de modification | Paiements **Stripe** apparaissent auto après webhook. Si montant incorrect → contactez gestionnaire/admin (vous ne pouvez pas corriger). |
| **Mes documents** (`/mes-documents`) | `GET /api/moi/documents` → filtre `documents.artiste_id = votre_id` (GED scopée) | Vos documents : contrats, conventions, factures, fiches techniques — nom, type, date, taille, statut signature (si UniversalSign) | **Lecture seule** — téléchargement (PDF/images) ; **pas d'upload**, pas de signature (côté structure) | Documents **signés** : vous voyez le PDF final. Documents **en attente de votre signature** : lien UniversalSign dans le détail (si configuré par la structure). |
| **Modules** (`/modules-actifs`) | Interrogation registre central (cache 5 min) | Modules du store souscrits par la structure (ex. billetterie avancée, newsletter, etc.) | Lecture seule — description, version, statut | Repli non bloquant si registre injoignable (`VITRINE_PORTFOLIO_ACTIVE` en local). |

> **Pas de création, pas d'édition, pas de suppression** — vos 3 pages sont **lecture seule** par conception.

---

## 4. Vos droits exacts (MATRICE & routes dédiées)

| Domaine | Mécanisme | Droits effectifs | Commentaire |
|---------|-----------|------------------|-------------|
| **Tables métier (17 tables)** | MATRICE `estAutorise(role, table, droit)` | ❌ Lecture / ❌ Écriture / ❌ Suppression | `artiste` **absent** de toute la MATRICE — deny-by-default total |
| **Événements (vos dates)** | `GET /api/moi/evenements` (middleware vérifie `role === "artiste"`) | ✅ Lecture (scopée) | Jointure `evenements_artistes` → vos événements only. 403 pour tout autre rôle. |
| **Paiements (vos paiements)** | `GET /api/moi/paiements` (middleware vérifie `role === "artiste"`) | ✅ Lecture (scopée) | Filtre `paiements.artiste_id = votre_artiste_id`. 403 autres rôles. |
| **Documents (vos documents)** | `GET /api/moi/documents` (même logique) | ✅ Lecture (scopée) | Filtre `documents.artiste_id`. GED globale (`/documents`) invisible. |
| **Chatter / Mentions** | `GET /api/chatter/mentions` + push `notifierMention` | ✅ Lecture vos mentions / ✅ Écriture (répondre dans fil) | Si on vous `@mentionne` sur une fiche (événement, matériel, paiement) → push + notif. |
| **Erreurs / Améliorations** | `POST /api/erreurs` + `POST /api/demandes-amelioration` | ✅ Écriture (signalement) | Bouton feedback bas à droite — même droit que tous rôles authentifiés. |
| **Modules actifs** | `/modules-actifs` (pas de droit table-wide) | ✅ Lecture | Ouvert à tout connecté. Interroge registre central. |
| **Scan billets** | `estAutorise(role, "billets", "ecriture")` | ❌ | Vous n'avez pas `billets:ecriture` → bouton absent. |
| **Vitrine publique** | `/vitrine`, `/vitrine/evenements`, `/widget` | ✅ Lecture (public) | Accessible **sans connexion** — comme n'importe quel visiteur. |

---

## 5. Cas d'usage typiques (parcours bout en bout)

### 5.1 Avant un concert — vérification
1. **Connexion** → `/mes-evenements` : vérifier date, heure, lieu, cachet prévu, statut billetterie.
2. **Fiche détail** : cliquer sur l'événement → voir fiche technique, plan de scène, contacts régie (si renseignés par la structure dans la fiche événement).
3. **Mes paiements** : vérifier si acompte versé (statut « payé »), montant, date.
4. **Mes documents** : télécharger contrat signé, fiche technique, plan d'accès.

### 5.2 Après un concert — suivi paiement
1. **Mes paiements** : rafraîchir (F5) → vérifier apparition du solde (paiement final).
2. **Si écart** : noter le montant/date → contacter le gestionnaire/admin par mail/téléphone (pas de messagerie interne pour vous).
3. **Mes documents** : récupérer facture émise par la structure (si déposée en GED).

### 5.3 Signature de contrat / convention
1. **Notification** (mail ou mention Chatter) : « Document en attente de votre signature ».
2. **Mes documents** → cliquer sur le document → lien **UniversalSign** (si configuré) → signature électronique.
3. Une fois signé : document marqué « signé » dans la GED → vous le retrouvez dans « Mes documents » avec statut ✅.

### 5.4 Communication avec l'équipe (Chatter)
- Sur la fiche de **votre événement** (ou matériel, paiement) : l'équipe peut vous `@mentionner`.
- Vous recevez : **push navigateur** (si autorisé) + **notification in-app** (`/notifications` → onglet « Mentions »).
- Cliquer → ouvre la fiche → répondez dans le fil de discussion (Chatter).
- **Important** : Les mentions ne sont **pas désactivables** (attente de réponse).

---

## 6. Questions fréquentes (FAQ Artiste)

| Question | Réponse |
|----------|---------|
| **Je me connecte mais je ne vois rien (listes vides).** | Votre compte utilisateur n'est pas lié à une fiche Artiste. Demandez à l'administrateur : `/utilisateurs/[votre-id]` → éditer → champ `artiste_id` = ID de votre fiche `/artistes`. |
| **Pourquoi je n'ai pas accès à la billetterie / aux contacts / aux adhérents ?** | Par conception : le rôle `artiste` n'a **aucun droit table-wide** dans la MATRICE. Vous ne voyez que **vos** données via les 3 routes `/api/moi/*`. |
| **Je veux modifier mon cachet / mes coordonnées.** | Impossible en autonomie. Demandez à l'administrateur de mettre à jour votre fiche `/artistes/[id]`. |
| **Un paiement est manquant / montant incorrect.** | Vous ne pouvez pas modifier. Contactez le gestionnaire ou l'administrateur de la structure (ils ont `paiements:ecriture`). |
| **Comment signer un contrat ?** | Si UniversalSign est configuré : `/mes-documents` → document concerné → bouton « Signer » → lien UniversalSign → signature → retour auto. Sinon : imprimez, signez, scannez, renvoyez par mail à l'admin. |
| **Je reçois une notification « mention » — je dois répondre ?** | Oui, les mentions `@vous` attendent une réponse (push direct, non désactivable). Cliquez la notif → répondez dans le Chatter de la fiche. |
| **Puis-je voir les stats de billetterie de mes dates ?** | `/mes-evenements` → fiche détail → vous voyez le nombre de billets vendus / capacité (si billetterie publiée). Pas de stats avancées (réservé gestionnaire/admin). |
| **Est-ce que je vois la vitrine publique de la structure ?** | Oui, comme n'importe quel visiteur : `https://<sous-domaine>.midaserp.com/vitrine` (sans connexion). Votre nom peut y apparaître si la structure publie des événements vous concernant. |

---

## 7. Qui appeler en cas de problème ?

| Situation | Contact |
|-----------|---------|
| **Compte non lié à fiche artiste (listes vides, 403)** | Administrateur de la structure (seul habilité `/utilisateurs`) |
| **Erreur sur un paiement (manquant, montant, date)** | Gestionnaire ou administrateur (droits `paiements:ecriture`) |
| **Document à signer / contrat à mettre à jour** | Gestionnaire / administrateur (GED + UniversalSign) |
| **Infos event incorrectes (date, lieu, cachet, fiche technique)** | Gestionnaire / administrateur (droits `evenements:ecriture`) |
| **Problème technique (connexion, page qui plante)** | Administrateur → ticket `/support` vers équipe MIDAS |
| **Perte mot de passe** | Administrateur (peut réinitialiser via `/utilisateurs/[id]` → nouveau MDP) |

> **Références** : `README.md` § « Rôle "artiste" : accès en libre-service » (lignes 125–142), `src/lib/autorisation.ts` (MATRICE), `src/components/barre-navigation.tsx` (SECTIONS_ARTISTE), `src/app/mes-evenements/page.tsx`, `src/app/mes-paiements/page.tsx`, `src/app/mes-documents/page.tsx`.