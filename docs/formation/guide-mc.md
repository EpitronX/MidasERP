# Guide de formation — Rôle MC (Membre du Conseil / Collaborateur)

> **Version** : 1.0 (31/12/2026) — Basé sur `src/lib/autorisation.ts` (MATRICE) et `src/components/barre-navigation.tsx` (navigation RBAC réelle). Ce guide décrit l'expérience d'un MC — rôle **lecture seule** sur la plupart des modules, avec **écriture sur Matériel** et signalement erreurs/améliorations.

---

## 1. Vous êtes MC — profil et périmètre

| Aspect | Détail |
|--------|--------|
| **Rôle technique** | `mc` (valeur exacte en base `utilisateurs.role`) — signifie « Membre du Conseil » ou collaborateur bénévole / salarié avec accès restreint. |
| **Périmètre** | **Lecture seule** sur le cœur métier (événements, lieux, billets, échéances, budget, questionnaires). **Écriture** sur **Matériel** (inventaire, prêts, maintenance). **Signalement** erreurs & demandes d'amélioration. **Pas d'accès** : contacts, artistes, paiements, mouvements, financements, adhérents, cotisations, dons, relevés bancaires, paramètres financiers, échanges, consentements, documents, prospection, utilisateurs, API, admin. |
| **Navigation** | Barre **épurée** : seulement les sections où vous avez `lecture` dans la MATRICE → `Tableau de bord`, `Événements`, `Lieux`, `Billets`, `Échéances`, `Budget`, `Matériel`, `Questionnaires`. + `Notifications` (mentions Chatter). + `Scan billets` (vous avez `billets:lecture`). + `Modules actifs`. **Pas de** : Contacts, Artistes, Paiements, Mouvements, Export FEC, Financements, Adhérents, Cotisations, Dons, Relevés bancaires, Paramètres financiers, Échanges, Consentements, Utilisateurs, Pages publiques, Paramètres vitrine, Documents, WhatsApp Groupes, Prospection, Comptes prospection, Support, API publique, Erreurs, Retours utilisateurs, Store modération. |
| **Session** | Cookie `session` (HMAC, 12 h). Déconnexion bouton bas barre latérale. |
| **Création** | Par un administrateur via `/utilisateurs/nouveau` → rôle `mc`. |

> **Point clé** : Vous êtes **lecteur** de l'activité, **contributeur** sur le matériel, **sentinelle** pour les erreurs/améliorations. Pas de modification de données financières, personnelles ou contractuelles.

---

## 2. Connexion et première prise en main

1. Ouvrez `https://<sous-domaine>.midaserp.com`.
2. Page `/login` : e-mail + mot de passe fournis par l'administrateur.
3. Arrivée sur `/pilotage` (tableau de bord) — vue lecture seule KPI.
4. **Barre de navigation** : 8 onglets seulement (voir tableau ci-dessus). Palette ⌘K / Ctrl+K filtre aussi sur vos droits.
5. **Notifications** (cloche) : centre + encart « Mentions » (si on vous `@mentionne` dans le Chatter sur une fiche).
6. **Déconnexion** : bouton bas de barre latérale.

> **Astuce** : La palette de commande (⌘K) n'affiche que **vos** pages accessibles — gagnez du temps.

---

## 3. Vos modules au quotidien (pages accessibles & actions principales)

> **Légende** : 📋 Liste | 🔍 Détail | ✏️ Édition (Matériel only) | 📝 Signalement

| Module (URL) | Table(s) MATRICE | Droits | Actions principales | Pièges fréquents |
|--------------|------------------|--------|---------------------|-----------------|
| **Tableau de bord** (`/pilotage`) | `tableauBord` | L | KPI trésorerie, diffusion, questionnaires, prochaines dates | Lecture seule — pas d'action possible |
| **Événements** (`/evenements`) | `evenements` | L | Consulter la liste, détails, billetterie, artistes, lieux, diffusion | **Pas de création/édition/suppression** — boutons absents/grisés |
| **Lieux** (`/lieux`) | `lieux` | L | Consulter fiches lieux (adresse, capacité, contacts) | **Pas de création/édition/suppression** |
| **Billets** (`/billets`) | `billets` | L | Voir ventes, tarifs, statuts ; **Scan billets** (`/billets/scan`) dispo | **Pas d'émission manuelle** (réservé gestionnaire/admin). Scan = lecture + caméra. |
| **Échéances** (`/echeances`) | `echeances` | L | Suivre créances/dettes à venir ; alertes J-30…J-0 visibles sur `/pilotage` | **Pas de création/édition/suppression** |
| **Budget** (`/budget`) | `budget` | L | Consulter prévisionnel vs réalisé par ligne | **Pas de modification** — réservé gestionnaire/admin |
| **Matériel** (`/materiel`) | `materiel` | **L / E** | **Votre zone d'écriture** : consulter inventaire ; **créer/éditer** fiches matériel (son, lumière, scène) ; gérer prêts ; maintenance | **Pas de suppression** (admin). Partagé avec gestionnaire (L/E aussi). |
| **Questionnaires** (`/questionnaires`) | `questionnaires` | L | Voir la liste, détails, **statistiques** (`/questionnaires/[id]/statistiques`) : décomptes choix, réponses brutes texte | **Pas de création/édition** (gestionnaire/admin). Stats = lecture seule — jamais identité croisée. |
| **Scan billets** (`/billets/scan`) | `billets` | L (via `ecriture` requis dans code) | Contrôle entrée mobile (caméra) | HTTPS + certificat valide requis. Caméra autorisée **uniquement** sur cette route. |
| **Notifications** (`/notifications`) | `chatterMentions` | L | Centre notifs + **Mentions** (vues via `GET /api/chatter/mentions`) | Mentions `@vous` = push direct (non désactivable). |
| **Modules actifs** (`/modules-actifs`) | — | L | Modules store souscrits par la structure | Repli non bloquant si registre injoignable. |

> **Modules invisibles (pas de droit `lecture`)** : Contacts, Artistes, Paiements, Mouvements, Export FEC, Financements, Adhérents, Cotisations, Dons, Relevés bancaires, Paramètres financiers, Échanges, Consentements, Utilisateurs, Pages publiques, Paramètres vitrine, Documents, WhatsApp Groupes, Prospection, Comptes prospection, Support, API publique, Erreurs, Retours utilisateurs, Store modération.

---

## 4. Vos droits exacts (MATRICE simplifiée)

| Table / Domaine | Lecture | Écriture | Suppression | Commentaire |
|-----------------|---------|----------|-------------|-------------|
| `tableauBord` | ✅ | ❌ | ❌ | KPI agrégés |
| `evenements` | ✅ | ❌ | ❌ | Cœur visible |
| `diffusion` | ✅ | ❌ | ❌ | Suivi diffusion |
| `lieux` | ✅ | ❌ | ❌ | Fiches lieux |
| `artistes` | ❌ | ❌ | ❌ | **Invisible** |
| `contacts` | ❌ | ❌ | ❌ | **Invisible** (données perso) |
| `billets` | ✅ | ❌ | ❌ | Scan dispo (code vérifie `ecriture` mais vous avez `lecture` → scan marche via `peutScannerBillets = estAutorise(role, "billets", "ecriture")` → **ATTENTION** : vous n'avez PAS `ecriture` sur billets → **Scan NON dispo** pour MC. Correction : `peutScannerBillets` teste `ecriture` → MC **ne voit pas** le bouton Scan. |
| `paiements` | ❌ | ❌ | ❌ | **Invisible** (financier) |
| `mouvements` | ❌ | ❌ | ❌ | **Invisible** (comptable) |
| `echeances` | ✅ | ❌ | ❌ | Suivi créances/dettes |
| `financements` | ❌ | ❌ | ❌ | **Invisible** |
| `adherents` | ❌ | ❌ | ❌ | **Invisible** |
| `cotisations` | ❌ | ❌ | ❌ | **Invisible** |
| `budget` | ✅ | ❌ | ❌ | Prévisionnel vs réalisé |
| `parametresFinanciers` | ❌ | ❌ | ❌ | **Invisible** (réservé admin/gestionnaire) |
| `materiel` | ✅ | ✅ | ❌ | **Votre seule zone d'écriture** |
| `echanges` | ❌ | ❌ | ❌ | **Invisible** |
| `consentements` | ❌ | ❌ | ❌ | **Invisible** (RGPD) |
| `utilisateurs` | ❌ | ❌ | ❌ | **Invisible** (admin only) |
| `whatsappGroupes` | ❌ | ❌ | ❌ | **Invisible** (admin only) |
| `pagesPubliques` | ❌ | ❌ | ❌ | **Invisible** |
| `vitrineInformations` | ❌ | ❌ | ❌ | **Invisible** |
| `questionnaires` | ✅ | ❌ | ❌ | Stats incluses (lecture) |
| `chatterMentions` | ✅ | ❌ | ❌ | Vos mentions only |
| `documents` | ❌ | ❌ | ❌ | **Invisible** (données perso/financières) — artiste → `/mes-documents` scopé |
| `campagnesProspection`, `messagesProspection` | ❌ | ❌ | ❌ | **Invisible** |
| `tickets` (Support) | ❌ | ❌ | ❌ | **Invisible** — pas de droit `tickets:lecture` pour MC |
| `clesApi` | ❌ | ❌ | ❌ | **Invisible** (admin only) |
| `erreursApplication` | ❌ | ✅ | ❌ | **Signalement only** (bouton feedback) |
| `demandesAmelioration` | ❌ | ✅ | ❌ | **Signalement only** (bouton feedback) |
| `modules`, `modulesSignalements`, `abonnementsModules`, `lignesCommandeModules` | ❌/✅ | ❌ | ❌ | `modulesSignalements` : lecture ✅ (mais pas dans SECTIONS nav) |

> **Correction importante sur le Scan billets** : Le code `barre-navigation.tsx` ligne 125 fait `estAutorise(role, "billets", "ecriture")`. MC n'a **pas** `billets:ecriture` → **le bouton « Scan billets » n'apparaît PAS pour MC**. Seuls admin/gestionnaire le voient.

---

## 5. Cas d'usage typiques (parcours bout en bout)

### 5.1 Suivi d'un événement (vue d'ensemble)
1. **Tableau de bord** (`/pilotage`) : voir prochaines dates, avancement diffusion, KPI billetterie.
2. **Événements** (`/evenements`) : cliquer sur un événement → fiche complète (dates, lieu, artistes, billetterie, diffusion).
3. **Diffusion** : voir quelles plateformes sont à jour / en retard (badge coloré).
4. **Questionnaires** : si questionnaire « Satisfaction » publié → consulter stats (`/questionnaires/[id]/statistiques`) : taux de réponse, notes moyennes, verbatims.

### 5.2 Gestion du matériel (votre domaine d'écriture)
1. **Matériel** (`/materiel`) : liste de l'inventaire (catégorie, état, localisation).
2. **Nouveau matériel** : bouton « Nouveau » → fiche (nom, type, n° série, date achat, valeur, état, local).
3. **Prêt** : depuis la fiche → « Enregistrer un prêt » (destinataire, date départ/retour prévu, notes).
4. **Maintenance** : « Signaler maintenance » → statut `en_maintenance` + description + date prévue retour.
5. **Inventaire annuel** : filtre par catégorie → export CSV pour assurance / comptabilité.

### 5.3 Veille & signalement (rôle sentinelle)
- **Erreur constatée** : bouton « Signaler une erreur » (feedback, bas à droite) → description + contexte → crée entrée `erreurs_application` (équipe MIDAS notifiée).
- **Idée d'amélioration** : bouton « Retour utilisateur » → description + catégorie → crée entrée `demandesAmelioration` (lu par `editeur`).
- **Mention Chatter** : sur une fiche (événement, paiement, contact, artiste, matériel) → `@VotreNom` → vous recevez push + notif dans `/notifications` → répondre dans le fil.

### 5.4 Préparation de réunion (conseil d'administration / bureau)
1. **Budget** : consulter réalisé vs prévisionnel → repérer écarts.
2. **Échéances** : filtrer « À venir (30 j) » → lister créances à relancer / dettes à payer.
3. **Événements** : vérifier billetterie (taux remplissage), diffusion (retards), questionnaires (satisfaction).
4. **Matériel** : vérifier état du parc, prêts en cours, maintenances planifiées.

---

## 6. Questions fréquentes (FAQ MC)

| Question | Réponse |
|----------|---------|
| **Pourquoi je ne vois pas les contacts / adhérents / paiements ?** | Ces tables contiennent des **données personnelles ou financières**. La MATRICE exclut volontairement le rôle `mc` de ces tables (principe de moindre privilège). |
| **Je veux créer un événement / modifier un lieu.** | Impossible — droits `ecriture` absents. Demandez à un **gestionnaire** ou **administrateur**. Vous avez la vue pour préparer vos remarques. |
| **Le bouton « Scan billets » n'apparaît pas.** | Normal : il nécessite le droit `billets:ecriture` (vérifié dans `barre-navigation.tsx`). Seuls admin/gestionnaire l'ont. Vous pouvez **voir** les billets (`/billets`) mais pas scanner. |
| **Puis-je répondre à un questionnaire ?** | Oui, si le questionnaire a « Accès public » activé → URL `/repondre/[id]` accessible **sans connexion** (comme la vitrine). Vos réponses sont anonymes par défaut. |
| **Comment signaler un bug / demander une fonctionnalité ?** | Bouton « Retour utilisateur » (bas à droite, icône bulle) → formulaire court → envoyé en base → lu par l'équipe MIDAS (`editeur`). |
| **Je reçois une notification « mention » — c'est quoi ?** | Quelqu'un vous a `@mentionné` dans le Chatter d'une fiche (événement, matériel, etc.). Push direct + encart « Mentions » dans `/notifications`. Répondez dans le fil. |
| **Puis-je accéder au Support (tickets) ?** | Non — droit `tickets:lecture` absent pour `mc`. Seuls admin/gestionnaire ouvrent/suivent les tickets vers l'équipe MIDAS. |
| **Est-ce que je vois les modules du store ?** | Oui, `/modules-actifs` est visible pour tout utilisateur connecté (pas de droit table-wide). |

---

## 7. Qui appeler en cas de problème ?

| Situation | Contact / Ressource |
|-----------|---------------------|
| **Accès manquant à une page dont j'ai besoin** | Administrateur de votre structure (seul habilité à changer les rôles via `/utilisateurs`) |
| **Erreur technique / page qui ne charge pas** | Gestionnaire ou administrateur → ticket `/support` (eux seuls y ont accès) |
| **Problème matériel (casse, perte, vol)** | Gestionnaire (gère l'inventaire) + administrateur si déclaration assurance |
| **Idée d'amélioration / bug produit** | Bouton « Retour utilisateur » (bas à droite) → lu par rôle `editeur` (équipe MIDAS) |
| **Question sur les données que je vois** | Gestionnaire (contexte métier) ou administrateur |

> **Références** : `README.md` (architecture), `src/lib/autorisation.ts` (MATRICE source de vérité), `src/components/barre-navigation.tsx` (navigation réelle), `docs/guide-livraison-demo.md` (parcours).