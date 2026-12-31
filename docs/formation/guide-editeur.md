# Guide de formation — Rôle Éditeur (Équipe MIDAS — Régie & Support)

> **Version** : 1.0 (31/12/2026) — Basé sur `src/lib/autorisation.ts` (MATRICE : `editeur` = droits spécifiques sur `erreursApplication`, `demandesAmelioration`, `modules`, `modulesSignalements`), `src/components/barre-navigation.tsx` (sections masquées aux clients, visibles pour `editeur`), `README.md` (suivi erreurs, store modules, API publique). Ce guide décrit l'expérience **back-office éditeur** — non assignable via l'UI, créé hors ligne via `npm run db:creer-editeur`.

---

## 1. Vous êtes Éditeur — profil et périmètre

| Aspect | Détail |
|--------|--------|
| **Rôle technique** | `editeur` (valeur exacte en base `utilisateurs.role`) |
| **Périmètre** | **Outils de régie exclusivement** : consultation & traitement des **erreurs applicatives** (`/erreurs`), des **retours utilisateurs** (`/retours-utilisateurs`), modération du **Store modules** (`/modules` — registre central only). **Aucun accès** aux données métier des clients (événements, billetterie, comptabilité, adhérents, etc.). |
| **Navigation** | Barre **minimale & spécialisée** : seulement 3 onglets — « Erreurs » (`/erreurs`), « Retours utilisateurs » (`/retours-utilisateurs`), « Store (modération) » (`/modules`). + « Notifications » (mentions Chatter si `@vous`). + « Modules actifs » (`/modules-actifs`). **Pas de** : Tableau de bord, Événements, Lieux, Contacts, Billets, Paiements, Mouvements, Adhérents, Budget, Questionnaires, Documents, Utilisateurs, Pages publiques, Vitrine, Prospection, Support, API publique, Paramètres divers. |
| **Création** | **Hors UI uniquement** : `EDITEUR_EMAIL=… EDITEUR_MOT_DE_PASSE=… DATABASE_URL=… npm run db:creer-editeur` (sur le registre central OU sur un conteneur client selon besoin). Le schéma `utilisateurSchema` **exclut volontairement** `editeur` des rôles assignables via `/utilisateurs/nouveau`. |
| **Session** | Cookie `session` (HMAC, 12 h). Déconnexion bouton bas barre latérale. |
| **Déploiement** | Compte `editeur` typiquement créé sur le **registre central** (accès global aux erreurs/retours/store de tous les clients). Peut aussi exister sur un conteneur client pour support local. |

> **Philosophie** : Vous êtes l'**équipe MIDAS** — vous ne gérez pas l'association, vous gérez **la plateforme**. Vos outils sont transverses (tous clients confondus sur le registre) ou ciblés (store, API publique).

---

## 2. Connexion et première prise en main

1. Ouvrez `https://registre.midaserp.com` (registre central) **OU** `https://<client>.midaserp.com` (conteneur client selon où le compte a été créé).
2. Page `/login` : e-mail + mot de passe définis lors du `db:creer-editeur`.
3. Arrivée sur `/erreurs` (premier onglet de votre barre).
4. **Barre de navigation** : 3 onglets cœur + « Notifications » + « Modules actifs ». C'est **tout**.
5. **Notifications** (cloche) : mentions `@vous` dans le Chatter (sur fiches modules, signalements, etc.) — push direct non désactivable.
6. **Déconnexion** : bouton bas de barre latérale.

> **Important** : Si vous vous connectez sur un **conteneur client**, vous ne verrez que les erreurs/retours/modules de **ce client**. Sur le **registre central**, vous voyez **tous les clients** (tables partagées).

---

## 3. Vos 3 modules cœur (actions principales & pièges)

| Module (URL) | Table(s) MATRICE | Droits | Actions principales | Pièges fréquents |
|--------------|------------------|--------|---------------------|-----------------|
| **Erreurs** (`/erreurs`) | `erreursApplication` | **L / E / S** | Liste paginée (tri date, statut) ; filtres : client, version, fonction, gravité ; détail : stack trace, contexte, session utilisateur (anonymisée) ; actions : marquer « résolu », « en cours », « ignoré » ; **purge** (suppression) anciens erreurs ; export CSV pour analyse | **Registre central** = erreurs **tous clients** (colonne `client_id`). **Conteneur client** = erreurs **ce client only**. Ne pas confondre. Pas de rejeu de session (OpenReplay séparé). |
| **Retours utilisateurs** (`/retours-utilisateurs`) | `demandesAmelioration` | **L / E / S** | Liste : date, client, rôle auteur, catégorie (bug/évolution/UI/autre), description, statut (nouveau/à l'étude/planifié/en dev/test/produit/rejeté) ; détail : description complète, réponses équipe, historique statuts ; actions : changer statut, assigner, commenter (interne), fermer ; export CSV pour roadmap | **Ouvert à tous rôles** (écriture) + **clés API publiques** (tout scope) → bruit possible. Filtrer par client / statut. Notification mail équipe si `BREVO_CLE_API_TRANSACTIONNEL` + `FEEDBACK_EMAIL_DESTINATAIRE` configurés. |
| **Store (modération)** (`/modules`) | `modules`, `modulesSignalements` | **L / E / S** (modules) • **L / E** (signalements) | **Modules** : liste soumissions (brouillon/publié/rejeté) ; détail : manifeste, captures, prix, auteur ; actions : valider (publier), rejeter (motif), mettre en avant, modifier métadonnées ; **Signalements** : liste (module, signaleur, motif, statut) ; actions : traiter (avertir auteur, retirer module, rejeter signalement) | **Registre central uniquement** (table `modules` n'existe pas côté client). Modération = responsabilité éditeur (juridique, qualité, sécurité). `modulesSignalements` : mc/pilotage ont lecture seule. |

> **Modules actifs** (`/modules-actifs`) : visible pour tout connecté — liste les modules du store **souscrits par la structure** (interroge registre central). Vous y avez accès en lecture comme n'importe qui.

---

## 4. Vos droits exacts (MATRICE simplifiée)

| Table / Domaine | Lecture | Écriture | Suppression | Commentaire |
|-----------------|---------|----------|-------------|-------------|
| `erreursApplication` | ✅ | ✅ | ✅ | **Cœur métier** — tous clients (registre) ou un client (conteneur) |
| `demandesAmelioration` | ✅ | ✅ | ✅ | **Cœur métier** — tous rôles + clés API peuvent écrire ; vous traitez |
| `modules` (store) | ✅ | ✅ | ✅ | **Registre central only** — modération soumissions |
| `modulesSignalements` | ✅ | ✅ | ❌ | Signalements sur modules — mc/pilotage lecture seule |
| `abonnementsModules`, `lignesCommandeModules` | ❌ | ❌ | ❌ | Pas dans votre MATRICE (admin/gestionnaire/pilotage only) |
| `tickets` (Support) | ❌ | ❌ | ❌ | **Pas de droit** — tickets SAV côté registre = admin only (`/sav`) |
| **Toutes tables métier clients** (evenements, paiements, adherents, budget, etc.) | ❌ | ❌ | ❌ | **Invisibles** — vous ne gérez pas l'association |
| `utilisateurs`, `clesApi`, `webhooksAbonnements`, `connecteursProspection`, `parametresEntite`, `tauxTva`, `importsSoldeOuverture` | ❌ | ❌ | ❌ | **Réservé admin client** |
| `chatterMentions` | ✅ | ❌ | ❌ | Vos mentions only (si `@vous` sur fiche module/signalement) |

> **Règle** : La MATRICE est **deny-by-default**. `editeur` n'apparaît que sur 4 tables (`erreursApplication`, `demandesAmelioration`, `modules`, `modulesSignalements`). Tout le reste = absent = refusé.

---

## 5. Cas d'usage typiques (parcours bout en bout)

### 5.1 Triage quotidien des erreurs (routine matin)
1. **Connexion registre central** → `/erreurs` → filtre « Non résolu » + tri date décroissante.
2. **Analyser** : regrouper par `client_id` + `function` + `version` → identifier régressions / pics.
3. **Corréler** : si `SENTRY_DSN` configuré → ouvrir GlitchTip même erreur (lien dans détail si dispo) → corrélation OpenReplay (`midas:openreplay-session-pret` tag).
4. **Action** : « En cours » si investigation / dev ; « Résolu » si corrigé en prod (déploiement) ; « Ignoré » si bruit (ex. bot, scanner).
5. **Purge hebdo** : suppression erreurs > 90 j résolues (bouton « Purger » — droit `suppression`).

### 5.2 Traitement des retours utilisateurs (flux continu)
1. **`/retours-utilisateurs`** → filtre « Nouveau » → tri date.
2. **Qualifier** : lire description → catégorie (bug/évolution/UI/autre) → client → rôle auteur.
3. **Dédoublonner** : recherche texte / même client / même module → fusionner si doublon (changer statut « Doublon » + lien vers principal).
4. **Décider** : « À l'étude » (besoin analyse) → « Planifié » (dans roadmap sprint) → « En dev » / « En test » → « Produit » (changelog) → « Rejeté » (motif : hors scope / doublon / won't fix).
5. **Communiquer** : commentaire interne (équipe) + éventuel mail au client si `FEEDBACK_EMAIL_DESTINATAIRE` configuré.
6. **Export mensuel** : CSV → roadmap meeting (priorisation par client / impact / effort).

### 5.3 Modération Store modules (hebdo / à la soumission)
1. **`/modules`** → onglet « Soumissions » (statut `brouillon` ou `soumis`).
2. **Revue** : manifeste (permissions, API utilisées), captures écran, prix, description, auteur (client).
3. **Tests** : si possible, déployer en recette (feature flag Unleash) → vérifier pas de crash, pas d'accès données non déclarées, UI cohérente.
4. **Décision** : « Publier » (statut `publié`, visible dans store public) → « Rejeter » (motif obligatoire : sécurité / UX / doublon / non conforme charte) → « Mettre en avant » (flag `featured`).
5. **Signalements** (`modulesSignalements`) : traiter — avertir auteur / retirer module / rejeter signalement.
6. **Charte** : `/store/charte` (public) — référence pour décisions.

### 5.4 Support client « niveau 2 » (sur demande)
- Un client ouvre ticket `/support` → visible par admin/gestionnaire du client.
- Si escalade technique → admin client vous mentionne (`@equipe-midas`) dans Chatter ticket OU vous contacte via retour utilisateur.
- Vous investigatez via `/erreurs` (registre central) + logs serveur + GlitchTip + OpenReplay.
- Réponse via commentaire interne sur retour utilisateur OU mail direct.

---

## 6. Questions fréquentes (FAQ Éditeur)

| Question | Réponse |
|----------|---------|
| **Je me connecte sur un conteneur client mais je ne vois pas les erreurs des autres clients.** | Normal : sur un **conteneur client**, la table `erreurs_application` ne contient que les erreurs de **ce client**. Pour voir **tous les clients**, connectez-vous sur le **registre central** (`registre.midaserp.com`). |
| **Pourquoi je n'ai pas accès aux tickets SAV (`/sav`) ?** | La page `/sav` (registre central) nécessite `tickets:lecture` pour `administrateur` (registre). Le rôle `editeur` n'a **pas** ce droit dans la MATRICE. Les tickets clients sont gérés par l'équipe support via `/support` (côté client) et `/sav` (côté registre, admin only). |
| **Un client signale un bug mais je ne reproduis pas.** | 1) Vérifiez `/erreurs` (registre) pour ce `client_id` à la date/heure. 2) GlitchTip (si DSN) → même erreur ? 3) OpenReplay (session taguée) → rejeu. 4) Demandez au client : navigateur, étapes exactes, capture écran. |
| **Comment créer un compte éditeur pour un nouveau collègue ?** | `EDITEUR_EMAIL=collègue@midaserp.com EDITEUR_MOT_DE_PASSE="≥12 chars" DATABASE_URL=… npm run db:creer-editeur` (sur le registre central pour accès global). **Jamais via l'UI** (rôle exclu de `utilisateurSchema`). |
| **Je veux voir les stats d'usage d'un module du store.** | Pas encore implémenté. Actuellement : `/modules` montre métadonnées (téléchargements, note moyenne) si exposées dans le manifeste. Demandez à l'équipe dev d'ajouter métriques (feature flag Unleash possible). |
| **Un retour utilisateur contient des données sensibles (RGPD).** | Les retours sont **ouverts à tous rôles + clés API** → risque. Si données sensibles détectées : **anonymisez** le champ description (édition) + signalez à `security@midaserp.com`. Pas d'export auto hors équipe. |
| **Pourquoi je ne vois pas les paramètres financiers / TVA / entité ?** | Réservés à l'`administrateur` du client (engageant comptable/légal). L'éditeur ne gère **pas** la vie de l'association. |

---

## 7. Qui appeler / comment escalader ?

| Situation | Action / Contact |
|-----------|------------------|
| **Erreur critique affectant plusieurs clients (P0)** | 1) Créer entrée `/erreurs` si absente 2) Alerte équipe dev (canal `#midas-dev` + mail `tech@midaserp.com`) 3) Déclencher correctif + déploiement d'urgence (runbook prod) |
| **Retour utilisateur = faille sécurité / RGPD** | 1) Statut « À l'étude » + priorité « Sécurité » 2) `security@midaserp.com` + COORD1 3) Ne pas discuter en public (retour utilisateur visible par client) |
| **Module store = malware / fuite données / non-conforme** | 1) Retrait immédiat (`/modules` → « Retirer » = statut `retire`) 2) Signalement auteur + registre 3) `security@midaserp.com` + analyse code |
| **Besoin d'info métier pour analyser une erreur** | Demander à l'admin/gestionnaire du client concerné (via ticket `/support` client ou mail direct) — vous n'avez pas accès à leurs données. |
| **Évolution plateforme (nouveau KPI, champ, API)** | Processus standard : retour utilisateur (vous) → tri → roadmap → sprint → feature flag Unleash → rollout progressif. |
| **Perte mot de passe éditeur** | Réinitialisation hors UI : `EDITEUR_EMAIL=… EDITEUR_MOT_DE_PASSE=… npm run db:creer-editeur` (écrase le MDP). |

> **Références** : `README.md` (§ « Observabilité », « Feature flags », « API publique », « Limites connues »), `src/lib/autorisation.ts` (MATRICE `editeur`), `src/components/barre-navigation.tsx` (sections `erreurs`, `retours-utilisateurs`, `modules` commentées « réservé éditeur »), `docs/guide-livraison-demo.md` (smoke tests, monitoring), `infra/README.md` (GlitchTip, Unleash, OpenReplay).