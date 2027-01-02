# RSI12d — Audit Onboarding & Activation « largement utilisé » (MidasERP)

**Date :** 2027-01-02  
**Auteur :** sous-agent RSI12-D (lecture seule codebase ; écriture limitée aux 2 livrables)  
**Périmètre :** parcours d'activation admin + rôles + visiteur public, guidage in-app, empty states, faisabilité mesure d'adoption.  
**Sources R19 :** `docs/rsi-recherches/23-rsi12d-onboarding.md` (S1-S9).  
**Contexte décideur :** « l'outil doit être bien conçu et LARGEMENT UTILISÉ » (objectifs de conversion reportés). 2 chantiers nourris : (ROI#1) aide contextuelle/onboarding in-app ; (ROI#2) mesure d'adoption légère.

---

## 1. OBSERVE — Cartographie du parcours d'activation

### 1.a Parcours premier admin (candidat Aha : « premier événement créé avec billets en vente »)

| # | Étape réelle | Écran / preuve | Champs / actions | Blocage / friction |
|---|---|---|---|---|
| 1 | Bootstrap admin (hors produit) | `src/db/creer-administrateur.ts:10-55` ; `package.json` `db:creer-admin` | Env requis : `ADMIN_EMAIL`, `ADMIN_MOT_DE_PASSE` (≥12, L24-29), `DATABASE_URL` ; `ADMIN_NOM` optionnel. Crée ou met à jour le MDP. | Terminal + secrets manuels. Aucune UI. Aucune confirmation visuelle dans le produit. |
| 2 | Connexion | `src/app/login/page.tsx:10-78` | 2 champs requis : Email, Mot de passe. Bouton « Se connecter ». Erreur générique « Identifiants invalides. » (L34). | Pas de « mot de passe oublié », pas de SSO, pas de lien d'aide, pas de message premier démarrage. |
| 3 | Arrivée post-login | `src/app/page.tsx:1-12` + `src/app/layout.tsx:44-66` | Aucun champ. Home statique : « MIDAS ERP » + « Utilisez le menu ci-dessus pour accéder aux événements, lieux, artistes, contacts, billets et à la gestion financière. » | **Aucun CTA, aucune checklist, aucun guidage**. L'utilisateur doit deviner la prochaine action. Pas de redirection vers un wizard. |
| 4 | (Attendu) Configuration initiale entité | `src/app/api/configuration-initiale/entite/route.ts` (GET/PATCH/POST), `src/db/schema-metier.ts:969-991` (`parametresEntite.onboardingTermineLe`) | API seulement : PATCH renseigne nom/forme/SIRET/adresse/TVA/email/site/devise ; POST pose `onboardingTermineLe`. | **Aucune page UI** (`src/app` ne contient aucun dossier `configuration-initiale`, uniquement `src/app/api/configuration-initiale/`). Wizard backend mort côté utilisateur → `onboardingTermineLe` ne peut pas être posé via l'UI. |
| 5 | Créer un événement | `src/app/evenements/nouveau/page.tsx:43-72` ; `src/app/api/evenements/route.ts:53-85` ; `src/lib/validation.ts:41-56` (`evenementSchema`) | **2 requis** : Nom, Date. **1 optionnel affiché** : Capacité (jauge). API accepte aussi `lieuId`, `responsableId` (optionnels) — non exposés au formulaire de création. POST crée les lignes de diffusion automatiquement (`creerLignesDiffusionPourEvenement`, route.ts:75). | Faible friction de saisie. Mais aucun guidage « créez votre premier événement ». Après création → redirect `/evenements` (L35) sans toast de succès ni étape suivante proposée. |
| 6 | (Optionnel mais réel) Configurer lieux / types diffusion | `/lieux` (nav), `/evenements/[id]` section diffusion (`src/app/evenements/[id]/diffusion-checklist.tsx:139-142` affiche « Aucune plateforme de diffusion configurée. » si vide) | Dépendance non bloquante : lieu non requis pour créer un événement ; plateformes de diffusion = données paramétrables (table `diffusion_plateformes`, schema-metier:176+). | Si aucune plateforme configurée, la checklist diffusion est vide (message neutre, pas de CTA vers le paramétrage). |
| 7 | Créer un billet (backoffice) | `src/app/billets/nouveau/page.tsx:23-36` ; `src/app/billets/billet-form.tsx:117-201` ; `src/app/api/billets/route.ts` ; `src/lib/validation.ts:142-147` | **2 requis** : Événement (select), Prix (€). **Optionnels** : Contact, Source. `contactId` nullable, `source` nullable. | C'est un enregistrement manuel (billet confirmé en backoffice), **pas** une mise en vente publique. Aucun choix « type de billet / tarif public / canal de vente ». |
| 8 | « Mise en vente / diffusion » | Événement : pas de champ `publie` (schema-metier:150-175 : nom/date/lieu/statut/archive/responsable/capacite/communication*). Vitrine événements : `src/app/vitrine/evenements/page.tsx:40-47` affiche les événements futurs, non archivés, `statut != annule` ; **gâté par `portfolioActif()`** (L22-24 → `notFound()` si portfolio inactif). | Aucune action « publier/mettre en vente ». Visibilité vitrine = effet de bord (date future + non annulé) + option portfolio active. | **Pas de contrôle explicite de publication** (risque de surprise) ET pas de vrai flux « mise en vente ». |
| 9 | Première vente via vitrine/widget/checkout public | API : `src/app/api/public/billetterie/[evenementId]/checkout/route.ts` (POST, sans auth). UI publique : `src/app/vitrine/evenements/page.tsx` (liste seule, aucun lien/bouton d'achat), `src/app/widget/page.tsx` (liste seule), aucun `src/app/vitrine/evenements/[id]`. | Checkout exige : event `prevu` non archivé, jauge non dépassée, `stripeConfigure()` vrai (L97-102 sinon 503 `{ error: "Paiement non configuré (STRIPE_SECRET_KEY absent)" }`). | **BLOQUÉ sur 2 plans** : (A) **aucune UI d'achat** ne consomme l'API checkout (pas de bouton « Acheter », pas de page détail événement publique) ; (B) **Stripe requis** → 503 en démo sans clés (dégradation propre mais parcours injoignable). |

**Comptage (parcours interne « créer événement + enregistrer billet »)** : 5 étapes utilisateur (CLI → login → home → nouvel événement → nouveau billet), 2 écrans de formulaire, **4 champs obligatoires au total** (email, mdp, nom événement, date, + événement sélectionné & prix billet = 6 valeurs dont 4 strictement requises hors auth). Aucune dépendance bloquante (lieu/contact non requis). **Atteignable en démo sans clés.**

**Comptage (parcours « première vente publique »)** : **injoignable** en l'état (pas d'UI checkout + Stripe requis + vitrine événements conditionnée à `portfolioActif()`). Le Aha « billets en vente » est donc un **faux Aha** pour le produit actuel.

### 1.b Guidage existant

| Élément | Constat (preuve) |
|---|---|
| Message de bienvenue / onboarding | **Aucun.** Home = texte statique ( `src/app/page.tsx:1-12`). Aucune bannière « premiers pas ». |
| Checklist / wizard | **Aucun en UI.** API `configuration-initiale/entite` existe mais sans page (cf. 1.a étape 4). `onboardingTermineLe` jamais posé par l'UI. |
| Tooltips / aide contextuelle / « ? » | **Aucun** (recherche `bienvenue|onboarding|aide contextuelle|tooltip|guide de démarrage` dans `*.{ts,tsx}` → 0 occurrence UI, uniquement schéma/API). |
| Empty states actionnables | **Partiels, non guidants.** Exemples : événements `src/app/evenements/page.tsx:69-77,104-107` « Aucun événement pour le moment. » (mais lien « Nouvel événement » est déjà en haut, pas dans le vide) ; vitrine `src/app/vitrine/page.tsx:77` « Aucune actualité pour l'instant. » ; vitrine événements `src/app/vitrine/evenements/page.tsx:67` ; mes-dates `src/app/mes-evenements/page.tsx:64` ; mes-paiements `src/app/mes-paiements/page.tsx:73` ; diffusion vide `src/app/evenements/[id]/diffusion-checklist.tsx:141` « Aucune plateforme de diffusion configurée. » (pas de CTA). **Aucun empty state** sur `/billets` quand la liste est vide (`src/app/billets/page.tsx:51-64` map sans condition). Contacts : `« Aucun contact pour le moment »` avec guillemets typographiques incongrus (`src/app/contacts/page.tsx:50`). |
| Guidance hors-produit | `README.md`, `docs/guide-demo.md`, `docs/guide-livraison-demo.md`, `docs/formation/*` existent (aide externe). Utile démo/opérateur, **pas une aide in-app** (S1/S2 : la guidance au point d'usage est le levier d'usage). |
| Feedback / orientation post-action | Création événement → `router.push('/evenements')` sans confirmation (nouveau/page.tsx:35-36). Création billet → push `/billets` (billet-form.tsx:98-99). Pas de « prochaine étape » suggérée. |

### 1.c Parcours visiteur public

| Parcours | Constat (preuve) | Friction |
|---|---|---|
| `/vitrine` (actualités) | Liste des pages publiques publiées non expirées (`src/app/vitrine/page.tsx:23-78`). Liens vers événements/informations seulement si `portfolioActif()` (L54-66). Empty state neutre. | Clair mais passif. Pas de CTA de conversion (contact, billetterie). |
| `/vitrine/evenements` | Gâté `portfolioActif()` sinon `notFound()` (L22-24). Liste dates futures non annulées/archivées (L29-47). **Aucun lien vers détail/achat** (L54-65 : texte brut). | **Impasse de conversion** : le visiteur voit des dates mais ne peut ni acheter ni réserver ni s'inscrire. |
| `/vitrine/informations` | Gâté `portfolioActif()` (non relu en détail, même garde). | Dépend du portfolio. |
| `/widget` | 5 prochaines dates + 3 actus, liens actus vers `/vitrine/[id]` (widget/page.tsx:68-105). Aucun achat. | OK pour affichage embarqué ; aucune conversion. |
| `/repondre/[id]` | Public seulement si questionnaire `publie` ET `accesPublic`, sinon `notFound()` (repondre/[id]/page.tsx:26-28). Affiche titre/description/formulaire. | Gating correct. Parcours simple (1 page). Risque : 404 sec si lien partagé sur brouillon (comportement voulu, mais message non pédagogique). |
| Achat public (`/api/public/billetterie/[event]/checkout`) | POST sans auth, validation zod, refuse event absent/archivé/non-`prevu`/complet, puis Stripe Checkout (route.ts:28-145). | **Pas de front**. Sans Stripe → 503 explicite. Avec Stripe → fonctionnerait via API mais aucune page ne l'appelle. |

**Mobile :** pages simples (main/h1/ul/table/form natifs), pas de composant lourd ; la scan billet a un flux caméra dédié (`/billets/scan`). Mais la nav principale (`barre-navigation.tsx`) est une longue liste horizontale de liens (L153-178) — sur mobile, risque de débordement/ surcharge cognitive (à vérifier visuellement ; constat structurel).

### 1.d Parcours par rôle (premier login, sans bootstrap CLI)

Comptes créés par un admin (UI `/utilisateurs`, hors périmètre création publique). Rôles réels : `administrateur, gestionnaire, mc, artiste, pilotage, editeur` (`src/db/schema-metier.ts:17-35`, matrice `src/lib/autorisation.ts`).

| Rôle | Ce qu'il voit au 1er login | Premier « moment de valeur » | Friction |
|---|---|---|---|
| `administrateur` | Home statique + nav complète (toutes sections autorisées) (`barre-navigation.tsx:133-146`). | Créer un événement / consulter pilotage. | Aucune orientation ; nav très dense (≈30 entrées). |
| `gestionnaire` | Home statique + nav filtrée large (événements/lieux/artistes/contacts/billets/financier partiel selon MATRICE, pas utilisateurs/paramètres sensibles). | Créer/gérer un événement. | Idem, pas de « commencez ici ». |
| `mc` | Home statique + nav filtrée (proche gestionnaire opérationnel). | Gérer dates/billets. | Idem. |
| `pilotage` | Home statique + nav réduite (tableau de bord + sections lecture autorisées). | Voir `/pilotage` (KPI, diffusion, trésorerie, prévisionnel) — valeur immédiate même à vide (zéros/états vides explicites). | Moment de valeur accessible mais non pointé depuis la home. |
| `artiste` | Home statique + nav très réduite : Mes dates, Mes paiements, Mes documents, (+ Modules si conteneur client) (`barre-navigation.tsx:116-131`). | Consulter ses dates/paiements/docs. | Si `utilisateurs.artisteId` non lié ou aucun contenu, listes vides (« Aucune date / Aucun paiement / Aucun document pour l'instant », mes-evenements:64, mes-paiements:73) **sans explication** (« votre compte n'est pas encore lié à une fiche artiste » / « rien n'a été publié »). Dépendance de liaison admin non guidée. |
| `editeur` | Rôle équipe MIDAS (créé hors UI). Nav registre (erreurs, retours, modération store, etc. selon conteneur). | Supervision support/erreurs. | Hors parcours client ; pas un enjeu onboarding client. |

### 1.e Faisabilité de la mesure (ROI#2) — inventaire data réel

**Tables/champs exploitables sans migration (schéma lu) :**

| Signal | Source (schéma) | Mesurable ? | Usage |
|---|---|---|---|
| Compte créé / bootstrap | `utilisateurs.createdAt` (`schema-metier.ts:80`) ; pas d'event login | Partiel | Proxy « utilisateur existe ». Pas de « premier login ». |
| Premier événement (Aha candidat) | `evenements.createdAt` (`:163`), `evenements.date`, `evenements.statut`, `archive` | **Oui** | `min(createdAt)` par conteneur = activation événement. |
| Premier billet enregistré | `billets.dateAchat` (`:235`), `billets.statut` | **Oui** | `min(dateAchat)` = activation billetterie interne. |
| Première page publique publiée | `pagesPubliques.createdAt` (`:500`), `publie`, `expireLe` | **Oui** | activation vitrine/contenu. |
| Premier contact / lieu / artiste | `contacts.createdAt` (`:145`), `lieux.createdAt` (`:92`), `artistes.createdAt` (`:107`) | **Oui** | adoption modules CRM/répertoire. |
| Première cotisation / mouvement / paiement | `cotisations` (datePaiement), `mouvements.date/created?` (pas de createdAt lu, mais `date`), `paiements` | **Oui (partiel)** | adoption finance. |
| Audit des écritures | `audit_log` (`schema-audit.ts:10-30`) : `horodatage`, `utilisateurId`, `action`, `table`, `entiteId`, `chemin` — append-only | **Oui** | Proxy activité par utilisateur/module/jour ; base DAU/WAU « d'écriture » (pas des lectures). |
| Sessions / dernier login | **Absent.** `utilisateurs` n'a pas `lastLogin` (schema-metier:73-81). Auth = cookie HMAC stateless (`AGENTS.md`). | **Non** | DAU/MAU réels impossibles sans migration ou instrumentation. |
| Tracking produit | OpenReplay (`src/lib/openreplay.ts` utilisé par login/evenements/billets ; `SuiviUxClient`, consentement) | **Partiel / optionnel** | Possible si OpenReplay configuré + consentement ; pas une source DB locale fiable. |

**Conclusion mesurabilité :** activation/adoption par module = **OUI sans migration** (timestamps métier + `audit_log`). TTV « temps réel » depuis le login = **NON** (pas d'horodatage login) → utiliser proxy `min(createdAt utilisateur)` → `min(createdAt événement/billet)`. DAU/MAU = **NON natif** (pas de sessions) ; WAU/MAU « écriture » approximable via `audit_log.horodatage`.

### 1.f Dépendances & prérequis (résumé)

- **Démo sans clés (seed-demo)** : reachable pour créer/voir événement + billet backoffice + vitrine actualités. Paiement Stripe = 503 propre. `portfolioActif()` peut masquer `/vitrine/evenements` si option portfolio non active (dépend registre/feature flag) → à confirmer par environnement.
- **Vente publique bout-en-bout** : requiert Stripe (`STRIPE_SECRET_KEY`) + une UI d'achat (absente) + event `prevu` non archivé + capacité non atteinte.
- **Caméra scan** : HTTPS ou localhost (contrainte navigateur, hors code) — voir rsi6c.

---

## 2. ANALYZE — Constats (P0→P3) + score

### Score /100

| Sous-score | Note | Justif |
|---|---:|---|
| Chemin d'activation | 12/25 | Bootstrap CLI + home muette + aucune étape suivante ; chemin « event+billet interne » court (4 champs) mais non guidé ; « vente publique » injoignable. |
| Guidage existant | 3/20 | Aucun welcome/checklist/tooltip/aide in-app ; API onboarding orpheline (pas d'UI). |
| Empty states | 8/20 | Présents sur plusieurs pages mais texte neutre, sans CTA contextuel, sans « premier pas » ; billets sans empty state ; contacts avec guillemets. |
| Parcours visiteur | 10/20 | Vitrine/widget lisibles mais sans conversion (pas d'achat, pas de détail événement achetable) ; repondre OK ; 503 Stripe propre mais cul-de-sac. |
| Mesure possible | 14/15 | Proxys activation/adoption calculables sans migration (timestamps + audit_log) ; pas de session/login pour DAU/MAU réel. |
| **Total** | **47/100** | Le socle fonctionnel existe, mais l'activation repose sur la devinette et la vente publique est une impasse. |

### Constats

| ID | Prio | Constat | Preuve (fichier:ligne) | Impact | Correctif (1 ligne) |
|---|---|---|---|---|---|
| A-01 | P0 | **Aha « première vente publique » injoignable** : aucun UI d'achat, checkout API orphelin côté front. | `src/app/vitrine/evenements/page.tsx:54-66` (liste sans lien/action) ; absence de `src/app/vitrine/evenements/[id]` ; API seule `src/app/api/public/billetterie/[evenementId]/checkout/route.ts:1-145` | Promesse « billets en vente » impossible ; visiteurs ne peuvent pas convertir. | Ajouter une page détail événement publique avec CTA « Réserver/Acheter » appelant le checkout (ou un parcours sans Stripe en mode démo). |
| A-02 | P0 | **Vente publique dépend Stripe + 503 sans clés** (dégradation propre mais bloquante démo). | `src/app/api/public/billetterie/[evenementId]/checkout/route.ts:96-102` | En démo sans clés, le parcours paiement échoue systématiquement ; TTV vente impossible. | Proposer un mode « réservation gratuite / inscription » sans Stripe (ou message guidé + fallback) pour la démo. |
| A-03 | P0 | **Home post-login muette (pas de CTA, pas de next step)**. | `src/app/page.tsx:1-12` | Chaque nouvel utilisateur (admin ou rôle) atterrit sur un mur de texte ; temps-au-premier-acte non guidé. | Remplacer par un écran d'accueil orienté action (CTA « Créer mon premier événement » + liens selon rôle) ; 1 fichier. |
| A-04 | P1 | **Wizard configuration initiale orphelin (API sans UI)**. | `src/app/api/configuration-initiale/entite/route.ts:1-91` ; aucune page UI ; `onboardingTermineLe` (`schema-metier.ts:990`) jamais posé en UI. | Configuration entité (facturation/identité) non découvrable ; onboarding jamais « terminé ». | Créer `src/app/parametres-entite/page.tsx` (ou `/configuration-initiale`) branchée sur GET/PATCH/POST existants. |
| A-05 | P1 | **Aucun guidage in-app / checklist premier démarrage** (zéro welcome/tooltip). | Recherche codebase : aucune occurrence UI de bienvenue/onboarding/tooltip ; `src/app/layout.tsx:44-66` sans bannière. | Découverte par essai-erreur ; +risque d'abandon précoce (S1 : guidance → churn S1 ÷2, usage +46,6 %). | Ajouter une checklist « Premiers pas » conditionnelle (entité → 1er événement → 1er billet → 1ère page publique). |
| A-06 | P1 | **Empty states non actionnables / incomplets**. | `src/app/evenements/page.tsx:104-107` (texte seul) ; `src/app/billets/page.tsx:51-64` (aucun empty state) ; `src/app/evenements/[id]/diffusion-checklist.tsx:141` (pas de CTA config) ; `src/app/contacts/page.tsx:50` (guillemets). | L'utilisateur en liste vide n'est pas guidé vers l'action créatrice. | Ajouter un empty state avec CTA primaire (« Créer un… ») + micro-texte d'aide par liste. |
| A-07 | P1 | **TTV/login non mesurable (pas de session/lastLogin)** ; activation seulement par proxy. | `src/db/schema-metier.ts:73-81` (utilisateurs sans lastLogin) ; auth cookie HMAC (`src/lib/auth.ts`, AGENTS). | Impossible de calculer TTV réel ni DAU/MAU sans ajout instrumentation. | Ajouter `derniereConnexionLe` (migration) OU journaliser connexion dans `audit_log` (événement dédié) ; exposer métriques en pilotage. |
| A-08 | P1 | **Parcours artiste sans lien = impasse silencieuse**. | `src/app/mes-evenements/page.tsx:21-42,64` ; `utilisateurs.artisteId` (`schema-metier.ts:78-79`). | Artiste voit des listes vides sans savoir que son compte n'est pas lié à une fiche artiste. | Afficher un message explicatif si `artisteId` null (« compte non lié à une fiche artiste — contactez un administrateur »). |
| A-09 | P1 | **`/vitrine/evenements` masqué si portfolio inactif** (`notFound`). | `src/app/vitrine/evenements/page.tsx:22-24` | L'événement créé n'est pas visible publiquement en environnement sans option portfolio ; contredit le « aha vitrine ». | Soit rendre la liste événements publique par défaut, soit afficher un état explicatif côté admin (« activez le portfolio pour publier »). |
| A-10 | P2 | **Aucune confirmation / next-step après création**. | `src/app/evenements/nouveau/page.tsx:35-36` ; `src/app/billets/billet-form.tsx:98-99` | L'utilisateur ne sait pas quoi faire ensuite (ex. « ajouter un billet », « voir sur la vitrine »). | Ajouter toast/encart post-création avec next step (« Événement créé — ajouter un billet »). |
| A-11 | P2 | **Nav plate très dense (≈30 liens)**, cognitive load élevé. | `src/components/barre-navigation.tsx:9-112,153-178` | Loi de Hick / surcharge : difficile de trouver « par où commencer ». | Regrouper par domaines (Programmation, Finance, CRM, Config) + replier secondaires. |
| A-12 | P2 | **Pas de contrôle explicite de publication des événements** (visibilité = effet de bord). | `schema-metier.ts:150-175` (pas de `publie`) ; vitrine filtre sur date/statut/archive (`vitrine/evenements/page.tsx:40-47`). | Publication involontaire possible ; modèle mental flou (« en vente » vs « visible »). | Ajouter un indicateur/flag de visibilité publique explicite (décision produit, migration). |
| A-13 | P2 | **Formulaire création événement n'expose pas le lieu** (alors que l'API/schema l'acceptent). | `src/app/evenements/nouveau/page.tsx` (nom/date/capacité seulement) vs `validation.ts:41-56` (`lieuId` optionnel). | Perte d'info utile au visiteur (vitrine affiche lieu) ; ressaisie ultérieure. | Ajouter sélection lieu (optionnelle) au formulaire de création. |
| A-14 | P2 | **Login sans récupération de mot de passe / sans aide**. | `src/app/login/page.tsx:48-78` | Blocage dur en cas d'oubli (dépend admin/CLI). | Ajouter lien « Mot de passe oublié ? contactez un administrateur » (cohérent avec pas de signup public). |
| A-15 | P3 | **Contacts empty state avec guillemets typographiques** (« »). | `src/app/contacts/page.tsx:50` | Détail de finition, incohérent avec les autres listes. | Retirer les guillemets. |
| A-16 | P3 | **Page repondre 404 sèche pour questionnaire non public/brouillon**. | `src/app/repondre/[id]/page.tsx:26-28` | Visiteur arrive sur 404 générique sans explication. | Afficher un message « Ce questionnaire n'est pas disponible » (page dédiée) au lieu de notFound. |

---

## 3. FIX (docs) — recommandations livrables

### 3.i Parcours d'activation recommandé (Aha moment proposé + chemin le plus court R22)

**Aha moment recommandé (réaliste, démo sans clés, < 5 min, J0)** :  
> **« Mon premier événement est créé et visible »** = un événement futur (non annulé/archivé) existe + il apparaît sur `/vitrine/evenements` (ou, à défaut si portfolio inactif, sur l'écran événements avec un statut clair).  
> Variante interne démo : **+ 1 billet enregistré** (valeur de suivi atteinte) — atteignable sans Stripe.

**Aha NON retenu (injoignable aujourd'hui)** : « première vente publique Stripe » (A-01/A-02 : pas d'UI d'achat, Stripe requis, portfolio gate).

**Parcours cible (chemin le plus court, R22 / Loi de Hick) :**

| Étape cible | Action | Champs | Justif retrait/facilitation |
|---:|---|---|---|
| C0 | Admin créé (CLI, inchangé) → afficher à la fin du script l'URL de login + « prochaine étape : connectez-vous » | 0 (déjà fait) | Réduit l'incertitude post-CLI (guidage hors-produit minimal). |
| C1 | Login → redirection 1er login vers `/bienvenue` (ou home enrichie) si `onboardingTermineLe` null / aucun événement | 2 (email/mdp) | Supprime l'étape « deviner quoi faire ». |
| C2 | Checklist « Premiers pas » (3 items max visibles) : (1) Renseigner mon organisation (optionnel, pré-rempli) (2) **Créer mon premier événement** (3) Publier une actu / voir la vitrine | item 2 = 2 champs (Nom, Date) | Loi de Hick : 1 CTA primaire, reste replié. |
| C3 | Créer l'événement (formulaire actuel) → succès = écran « Événement créé » avec 2 boutons : « Ajouter un billet » / « Voir sur la vitrine » | 2 requis | Next-step explicite (A-10) ; transforme la création en progression. |
| C4 | (Optionnel) Ajouter un billet (2 champs) | 2 requis | Valeur « suivi billetterie » démontrée, sans Stripe. |
| C5 | Voir la vitrine (lien direct) — événement visible si futur/non annulé | 0 | Boucle de valeur visible (Aha). |

**Total cible : 4 champs pour atteindre l'Aha (nom, date, + event/prix billet en option) en 3 écrans guidés, sans dépendance Stripe.**

### 3.ii Backlog onboarding/aide contextuelle (1 fichier/agent, vague correctifs)

| ID | Prio | Action | Fichier(s) cible (1 agent/fichier) | Effort | Dépendance |
|---|---|---|---|---|---|
| OB-01 | P0 | Home orientée action (CTA premier événement + liens rapides par rôle) | `src/app/page.tsx` | S | aucune |
| OB-02 | P0 | Empty state actionnable sur liste billets (CTA « Nouveau billet » + texte) | `src/app/billets/page.tsx` | S | aucune |
| OB-03 | P1 | Empty states actionnables événements/contacts (CTA dans le vide) | `src/app/evenements/page.tsx` | S | aucune |
| OB-04 | P1 | Empty state actionnable contacts (retirer guillemets + CTA) | `src/app/contacts/page.tsx` | S | aucune |
| OB-05 | P1 | Message explicite si artiste non lié (mes-dates) | `src/app/mes-evenements/page.tsx` | S | aucune |
| OB-06 | P1 | Message explicite si artiste non lié (mes-paiements) | `src/app/mes-paiements/page.tsx` | S | aucune |
| OB-07 | P1 | Message explicite si artiste non lié (mes-documents) | `src/app/mes-documents/page.tsx` | S | aucune |
| OB-08 | P1 | CTA sur diffusion vide (« Configurer les plateformes ») | `src/app/evenements/[id]/diffusion-checklist.tsx` | S | aucune |
| OB-09 | P1 | Page UI configuration initiale entité (branchée sur API existante) | `src/app/parametres-entite/page.tsx` (nouveau) | M | API déjà en place |
| OB-10 | P1 | Bandeau/checklist « Premiers pas » (conditionnel, dismissable) | `src/components/checklist-premiers-pas.tsx` (nouveau) + `src/app/layout.tsx` (intégration) | M | OB-01 |
| OB-11 | P2 | Next-step post-création événement (lien « Ajouter un billet / Voir vitrine ») | `src/app/evenements/nouveau/page.tsx` | S | aucune |
| OB-12 | P2 | Next-step post-création billet | `src/app/billets/billet-form.tsx` | S | aucune |
| OB-13 | P2 | Lien « mot de passe oublié ? contactez un admin » sur login | `src/app/login/page.tsx` | S | aucune |
| OB-14 | P2 | Exposer lieu (optionnel) à la création d'événement | `src/app/evenements/nouveau/page.tsx` | S | OB-11 (même fichier → séquencer) |
| OB-15 | P1 | Page détail événement publique + CTA réservation/achat (ou inscription sans Stripe) | `src/app/vitrine/evenements/[id]/page.tsx` (nouveau) | M | décision produit sur mode sans Stripe |
| OB-16 | P2 | Rendre `/vitrine/evenements` accessible sans portfolio (ou message explicite admin) | `src/app/vitrine/evenements/page.tsx` | S | décision produit |
| OB-17 | P3 | 404 pédagogique questionnaire non disponible | `src/app/repondre/[id]/page.tsx` | S | aucune |

*Note R1/R4 : OB-11 et OB-14 touchent le même fichier → à séquencer (pas en parallèle). OB-10 touche 2 fichiers → découper en 2 agents séquentiels.*

### 3.iii Spec metric-contract mesure adoption (v1, sans migration)

**Objectif v1 :** mesurer activation et adoption par proxys DB, affichage dans `/pilotage` (rôle `pilotage`/admin/gestionnaire, lecture seule existante). Aucune migration.

| Metric (nom) | Décision servie | Entité | Événement / formule (source) | Fenêtre | Exclusions |
|---|---|---|---|---|---|
| `activation_premier_evenement` | L'admin a-t-il atteint le Aha ? | conteneur (tenant) | `min(evenements.createdAt)` non null | depuis création conteneur | événements supprimés (hard delete) non comptés rétroactivement |
| `ttv_evenement_jours` | Délai avant valeur | conteneur | `min(evenements.createdAt) - min(utilisateurs.createdAt where role='administrateur')` (proxy signup) | 30 j glissants | si aucun event → null (« non activé ») |
| `activation_premier_billet` | Billetterie utilisée ? | conteneur | `min(billets.dateAchat)` | depuis création | billets annulés inclus (intention d'usage) |
| `activation_premiere_page_publique` | Vitrine utilisée ? | conteneur | `min(pagesPubliques.createdAt) where publie=true` | depuis création | pages expirées/non publiées exclues |
| `adoption_module_<x>` (events, billets, contacts, lieux, artistes, paiements, mouvements, cotisations, questionnaires, pages_publiques) | Quels modules vivent ? | conteneur | `count(*)` + `count(distinct date_trunc('week', createdAt/horodatage))` par table | 30/90 j | — |
| `utilisateurs_actifs_ecriture_7j` (proxy WAU) | Y a-t-il usage récurrent ? | conteneur | `count(distinct utilisateurId)` dans `audit_log` où `horodatage >= now()-7d` | 7 j | lignes sans utilisateurId (système) |
| `utilisateurs_actifs_ecriture_30j` (proxy MAU) | Stickiness proxy | conteneur | idem 30 j | 30 j | idem |
| `stickiness_ecriture` | DAU/MAU proxy | conteneur | `actifs_7j/actifs_30j` (ou DAU proxy impossible → afficher WAU/MAU) | 7/30 j | **DAU réel NON mesurable** (pas de session/login) |
| `feature_adoption_rate_<x>` | % utilisateurs ayant utilisé un module | conteneur | `utilisateurs distincts ayant une ligne audit_log.table=<x> / utilisateurs actifs total` | 30 j | rôles sans droit écriture exclus du dénominateur par module |

**Où l'afficher (v1)** : section « Adoption » dans `src/app/pilotage/page.tsx` (déjà le dashboard lecture seule rôles admin/gestionnaire/pilotage ; `pilotage` = lecture seule). Cartes : activé oui/non + date 1er Aha, TTV jours, WAU écriture, top modules utilisés. Pas de nouvelle route, pas de migration.

**v2 (si besoin, nécessite décision/migration)** : ajouter `utilisateurs.derniere_connexion_le` (MAJ au login) ou table `journal_connexions` pour vrai DAU/MAU/TTV-login ; événement `login_reussi` dans `audit_log`.

**Contrat (pattern S6 GraphJSON)** : chaque métrique ci-dessus = {nom, décision, entité, formule, fenêtre, exclusions} — à implémenter comme fonctions pures `src/lib/metriques-adoption.ts` (testables Vitest, sans DB dans les tests) + requêtes agrégées côté page pilotage.

---

## 4. VERIFY / limites

- Audit statique code (lecture). Aucune exécution DB, aucun test navigateur.
- `portfolioActif()` dépend du registre/feature flag (`src/lib/vitrine-portfolio.ts`) : le masquage `/vitrine/evenements` en notFound est confirmé dans le code, l'état réel par environnement dépend du flag.
- Les chiffres S1 (M&SOM 2015) sont repris de la mission (accès PDF potentiellement paywall) ; cohérents avec le résumé public de l'article.
- Pas de modification hors des 2 fichiers livrables. `docs/rsi-history` non touché (4 agents concurrents).

## Conclusion

MidasERP a un socle fonctionnel qui permet d'atteindre un Aha interne en ~5 minutes (événement + billet backoffice, 4 champs), **mais rien dans le produit ne guide vers cet Aha** : home muette, wizard d'onboarding orphelin (API sans UI), empty states sans CTA, nav dense, et aucun next-step post-création. Le Aha « billets en vente » demandé par la mission est **injoignable** aujourd'hui (pas d'UI d'achat publique + Stripe obligatoire + portfolio gate sur vitrine événements). La mesure d'adoption est **partiellement faisable sans migration** (timestamps + `audit_log`) pour l'activation et l'adoption par module, mais **pas** pour le TTV-login ni DAU/MAU (pas de session/lastLogin). Priorité : OB-01/02/03/05-08 (guidage/empty states, S) puis OB-15 (page achat/réservation publique, M, décision produit) + métriques pilotage v1.
