# MIDAS ERP — plateforme éditeur

Repo de la future plateforme web (Next.js + TypeScript + Drizzle + Postgres),
qui remplace le classeur Google Sheets / Apps Script comme architecture cible,
suite à la décision d'abandonner Sheets au profit d'un dépôt GitHub.

## État actuel

Registre central (clients, abonnements, versions, tickets) et modèle métier
complets, avec CRUD (API + interface) pour les 17 tables métier : Événements,
Lieux, Artistes, Contacts, Billets, Paiements, Mouvements, Échéances,
Financements, Adhérents, Cotisations, Budget, Matériel, Échanges,
Consentements, Pages publiques, Utilisateurs (gestion des comptes, rôles
et mots de passe réservée à l'administrateur) et Questionnaires (éditeur type
Google Forms). Chaque route
API vérifie l'authentification, l'autorisation par rôle et valide ses entrées
(zod). Authentification par session, migrations Drizzle versionnées, tests
unitaires, Docker/docker-compose, CI.

Ce qui n'est **pas** encore fait : la migration des données réelles depuis
Google Sheets (aucune donnée personnelle réelle n'a été utilisée pendant le
développement, uniquement des exemples simulés), et les écrans GED, signature
électronique et Pilotage (cadrés pour Sheets, à re-cadrer pour cette
architecture).

## Architecture retenue

- **Application** : Next.js (TypeScript), un seul projet pour le serveur et
  l'interface.
- **Base de données** : Postgres, via Drizzle ORM.
- **Hébergement** :
  - Tous les paliers, y compris gratuit ("Découverte") : un conteneur Docker
    dédié par client, avec Postgres auto-hébergé dans ce même conteneur (pas
    de projet Supabase payant par client, pour éviter un coût qui double par
    client). Seule la machine VPS est mutualisée entre clients (conteneurs
    légers), jamais la base de données (voir D24/D25 ci-dessous).
  - Déploiement : Hetzner ou OVH (VPS), CI/CD via GitHub Actions.
- **Registre central** (Clients, Abonnements, Versions, Tickets) : conçu avec
  des colonnes typées simples, pensé pour Postgres dès le départ (D16).

## Décisions reflétées dans ce scaffold

- D12 : télémétrie d'erreurs anonyme (version, fonction en échec, horodatage
  uniquement, pas de données client).
- D13 : vérification de licence non bloquante (le client applicatif doit
  tolérer une absence de réponse du registre central).
- D16 : registre central à colonnes typées, compatible Postgres dès le départ.
- D18/D21/D22 : trois paliers (Essentiel, Pro, Custom), tarification
  différenciée association vs PME, avec un seuil de ~81 000 €/an de recettes
  faisant basculer une association vers la tarification PME.
- D19 : facturation mensuelle et annuelle (annuel réduit, ~10 mois facturés
  sur 12).
- D24/D25 (mis à jour) : conteneur et base Postgres dédiés par client, y
  compris au palier gratuit (pas de serveur mutualisé au niveau base de
  données), routés par sous-domaine via un reverse-proxy partagé (voir
  "Déploiement" ci-dessous). Chaque client est isolé : aucun risque de fuite
  de données entre clients au niveau applicatif, l'isolation vient de
  l'infrastructure.
- Quota Brevo mutualisé : seul le registre central (clients/abonnements/
  deploiements, cette même base, mais conceptuellement un service à part
  des conteneurs clients) connaît l'usage de tous les clients. Chaque
  conteneur client appelle `/api/brevo/reserver-envoi` sur le registre
  avant d'envoyer, qui arbitre le quota de façon atomique (verrouillage de
  ligne Postgres) puis laisse le conteneur client appeler l'API Brevo
  lui-même.

## Reste à faire

- Migrer les données métier réelles de MIDAS (actuellement sur Google Sheets).
- Re-cadrer pour cette architecture : mise à jour automatique des clients
  (D15), GED (D10, à revoir hors Google Drive), signature électronique (D11),
  écran "Pilotage"/rappel hebdomadaire (cadrage fait pour Sheets, à adapter).
- Déploiement réel : un VPS de test a été commandé (Oracle Cloud Always
  Free), en attente de capacité disponible sur la forme Ampere A1.Flex à
  Paris ; repli possible sur VM.Standard.E2.1.Micro en attendant.
- Vérification de licence tolérante côté client déployé (l'endpoint central
  existe, D13 ; le comportement de repli en cas d'indisponibilité, et
  l'articulation exacte entre le registre central et chaque instance
  déployée, restent à clarifier avant de coder ce point).
- Envoi d'e-mails via Brevo lui-même (le quota est arbitré, cf.
  ci-dessous, mais rien n'appelle encore l'API Brevo : pas de fonctionnalité
  "envoyer une newsletter" dans l'interface pour l'instant, et aucune clé
  API Brevo réelle n'a été fournie pour la tester).
- Essentiel : décidé et seedé (`npm run db:seed`) — compte Brevo gratuit
  mutualisé (300/jour), 20 envois/jour par client, 150 contacts avec e-mail
  maximum par client (`plafond_contacts_email`, imposé côté API dans
  `POST /api/contacts` via `PLAFOND_CONTACTS_EMAIL`, injecté au conteneur du
  client à l'installation, cf. `scripts/provisionner-client.sh`). Refus
  bloquant avec message d'invitation à monter de palier, pas de file
  d'attente silencieuse.
- Pro et Custom : toujours à renseigner une fois décidés — un compte Brevo
  payant séparé pour Pro (`comptes_brevo`), rien pour Custom (BYOK, clé
  propre au client ; `PLAFOND_CONTACTS_EMAIL` absent du conteneur = pas de
  limite d'annuaire). Tant que `plafond_envois_email_par_jour` est NULL pour
  un palier, `/api/brevo/reserver-envoi` refuse l'envoi
  (`raison: "non_configure"`) plutôt que de l'autoriser sans limite.

## Rôle "artiste" : accès en libre-service

Décidé : lecture seule de ses propres dates et de ses propres paiements,
rien d'autre. Un artiste n'a aucun droit table-wide dans la matrice
d'autorisation (`src/lib/autorisation.ts`) — contrairement aux autres
rôles, son accès est scopé par ligne (ses propres données), ce que le
modèle d'autorisation binaire (rôle × table × droit) ne permet pas
d'exprimer seul. À la place :

- `utilisateurs.artiste_id` relie, quand le rôle est "artiste", le compte de
  connexion à sa fiche Artistes (renseigné dans la page "Utilisateurs", par
  un administrateur).
- `GET /api/moi/evenements` et `GET /api/moi/paiements` renvoient uniquement
  les lignes liées à cet artiste (jointure sur `evenements_artistes`, filtre
  sur `paiements.artiste_id`), 403 pour tout autre rôle.
- Pages `/mes-evenements` et `/mes-paiements` (lecture seule) ; la barre de
  navigation n'affiche que ces deux liens pour ce rôle, aucun des modules
  habituels.

## Pages publiques (vitrine)

Module de visibilité externe, pas un module de gestion interne : chaque
client peut publier de courtes annonces (titre, date optionnelle, texte
enrichi minimal, photos) visibles sans connexion sur
`<sous-domaine>.midaserp.com/vitrine`. Objectif : donner aux visiteurs
extérieurs une raison de revenir sur le site du client, et faire connaître
MIDAS ERP par la même occasion : un bandeau discret "Fait avec MIDAS ERP"
s'affiche en pied de vitrine, masquable via `MASQUER_BADGE_MIDASERP`
(réservé aux paliers Pro/Custom — le palier gratuit le garde toujours).

- **Pas un éditeur HTML complet** : le contenu est un texte brut avec une
  syntaxe minimale (`**gras**`, `*italique*`, lignes `- ` pour une liste),
  rendu par `src/lib/texte-riche.ts`. Volontairement : toute la saisie est
  échappée avant transformation, donc aucune injection HTML/JS possible
  depuis une page publique non authentifiée — point de sécurité important
  puisque n'importe quel visiteur peut la lire.
- **Photos** : upload réel (jpeg/png/webp/gif), stocké sur un volume
  Docker persistant (`uploads_data`, survit à un rebuild) et servi depuis
  `/uploads/...` ; URL externe toujours possible en complément (ni l'un ni
  l'autre n'autorise `javascript:` ou un schéma non http(s)). Nom de
  fichier toujours généré côté serveur, jamais celui envoyé par le client :
  pas de traversée de chemin possible. Taille maximale par palier via
  `PAGES_PUBLIQUES_MAX_MO` (décidé : 1 Mo au palier gratuit).
- **Plafonds par palier**, injectés au conteneur à l'installation (voir
  `scripts/provisionner-client.sh`) : `PLAFOND_PAGES_PUBLIQUES` (nombre de
  pages, absent = illimité) et `PAGES_PUBLIQUES_MAX_PHOTOS` (photos par
  page, absent = 1 — décidé : incluse même au palier gratuit, davantage
  réservé aux paliers supérieurs). Refus bloquant avec message d'upgrade,
  pas de file d'attente silencieuse (même logique que le plafond
  d'annuaire Essentiel).
- **Expiration (palier gratuit)** : `PAGES_PUBLIQUES_EXPIRATION_JOURS`
  (365 = 1 an) fixe la durée de vie d'une page à sa création ; passé ce
  délai, elle disparaît de `/vitrine` jusqu'à un renouvellement explicite
  (bouton "Renouveler" dans la page de gestion). Absent sur les paliers
  payants = jamais d'expiration.
- **Paiement du renouvellement (Stripe)** : décidé à 5 € (`STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES=500`,
  seedé dans `.env.example`). Si `STRIPE_SECRET_KEY` est configuré,
  "Renouveler" ouvre un paiement Stripe Checkout à ce montant ; la page
  n'est prolongée qu'à la confirmation du paiement, reçue sur
  `/api/stripe/webhook` (authentifié par la signature Stripe, à
  enregistrer côté Stripe sur cette URL avec l'événement
  `checkout.session.completed`, et `STRIPE_WEBHOOK_SECRET` renseigné en
  conséquence). **Non testé avec de vraies clés** (aucune clé Stripe
  fournie pendant le développement) : à vérifier en mode test Stripe avant
  mise en production. Sans ces variables, le renouvellement reste gratuit
  en un clic (comportement précédent, toujours utile en développement).
- Gestion (créer/éditer/publier/renouveler) réservée à administrateur et
  gestionnaire, page "Pages publiques" dans l'application.
- **Encadré intégrable (`/widget`)** : pour les clients qui ont déjà leur
  propre site, une page compacte (prochaines dates + dernières actus) à
  coller en iframe. `/widget` est explicitement exclu de l'en-tête
  `X-Frame-Options: DENY` posé ailleurs (voir `next.config.ts`) — c'est la
  seule page du site conçue pour être embarquée, d'où l'exception. Le code
  à copier-coller est affiché directement dans la page "Pages publiques".

## Portfolio vitrine (option payante)

Au-delà des pages publiques de base (incluses), un volet plus complet de
site vitrine (option payante, justifiée par l'hébergement et le stockage
supplémentaires). **Tarif décidé : 10 €/mois**, suivi côté registre
central dans `options_abonnement` (une ligne par client ayant souscrit
l'option).

**Activation automatisée** : le conteneur du client interroge
`/api/licence/verifier?clientId=...` (registre central, `REGISTRE_URL` +
`CLIENT_ID` à renseigner sur le conteneur) pour savoir si
`portfolio_vitrine` fait partie de ses options actives, avec un cache de
5 minutes en mémoire (`src/lib/vitrine-portfolio.ts`). Conforme à D13
(vérification non bloquante) : si le registre est injoignable ou non
configuré, repli sur le dernier résultat connu, puis sur
`VITRINE_PORTFOLIO_ACTIVE` (réglage manuel local, utile aussi en
développement sans registre central) — jamais d'erreur bloquante pour le
visiteur.

- `/vitrine/evenements` : événements à venir, générés automatiquement
  depuis le module Événements interne (jamais les événements annulés ou
  archivés, jamais de champ interne comme le budget ou les artistes).
- `/vitrine/informations` : présentation, adresse, contact, horaires —
  une seule ligne (`vitrine_informations`), éditée sur la page
  "Paramètres vitrine" (administrateur/gestionnaire).
- Sans l'option activée, ces deux routes publiques renvoient 404 et
  l'écriture sur `PUT /api/vitrine-informations` est refusée (403) même
  si quelqu'un appelle l'API directement — l'activation n'est pas qu'un
  simple masquage côté interface.
- La page "Paramètres vitrine" reste accessible même sans l'option
  activée, pour préparer le contenu à l'avance ; elle affiche alors un
  message indiquant que l'option n'est pas activée.

## Questionnaires (éditeur type Google Forms)

Décidé par qcm : démarré avant la communauté/le store (cf. Demande de MAJ),
avec un rôle dédié et un accès au cas par cas.

- `/questionnaires` (administrateur/gestionnaire : gestion complète ; mc :
  lecture seule) : éditeur (titre, description, statut brouillon/publié/
  archivé, questions — texte court/long, choix unique/multiple, échelle,
  date, e-mail — réordonnables, obligatoires ou non).
- **Rôle `pilotage`** (nouveau) : lecture seule des statistiques de
  questionnaires, aucun autre accès dans l'ERP (ni aux autres tables, ni à
  la gestion des questionnaires eux-mêmes).
- **Accès au cas par cas** : chaque questionnaire a un réglage "accès
  public" indépendant de son statut. Publié + accès public = joignable sans
  connexion sur `/repondre/[id]` (comme la vitrine) ; sinon réservé aux
  comptes internes.
- **Modèles prédéfinis** (au choix à la création, questions pré-remplies,
  modifiables ensuite comme n'importe quelle question) : "Gestionnaire de
  satisfaction" (après événement) et "Inscription / pré-inscription".
- **Statistiques** (`/questionnaires/[id]/statistiques`) : décompte par
  choix pour les questions à choix, liste des réponses brutes pour le texte
  libre — jamais les coordonnées d'un répondant individuel croisées avec
  ses réponses.
- Réponse anonyme par défaut (nom/e-mail facultatifs, demandés une seule
  fois par soumission).

## Traduction automatique de la vitrine publique

Décidé : traduction automatisée de l'ensemble de la vitrine, recalculée
chaque nuit (jamais à la demande d'un visiteur, pour ne pas payer un appel
de traduction à chaque page vue). Fournisseur : DeepL.

- `DEEPL_API_KEY` + `VITRINE_LANGUES_CIBLES` (ex. `en,de`) sur le
  conteneur du client. Sans clé, le service `cron` ne fait rien (et
  ressort aussitôt) — aucune erreur bloquante.
- `src/scripts/traduire-vitrine.ts` (service Docker `cron`, `crond`
  d'Alpine, exécution à 3h chaque nuit) traduit chaque page publique
  (titre + contenu) et les informations de la vitrine (texte + horaires)
  dans chaque langue cible, stocké dans `pages_publiques_traductions` /
  `vitrine_informations_traductions`. L'adresse, l'e-mail et le téléphone
  ne sont jamais traduits (ce sont des données, pas du texte).
- Les pages publiques (`/vitrine`, `/vitrine/[id]`, `/vitrine/informations`,
  `/widget`) affichent la traduction via `?lang=xx` si elle existe, sinon
  retombent sur le texte source (français) — jamais de traduction à la
  volée côté requête. Un sélecteur de langue (FR + langues configurées)
  apparaît sur chaque page publique, sauf `/widget` (trop à l'étroit ;
  la langue s'y choisit via `?lang=` dans l'URL de l'iframe).
- **Non couvert** : les noms d'événements (`/vitrine/evenements`), souvent
  des noms propres, ne sont pas traduits — seule la mise en page suit la
  langue choisie.
- **Non testé avec une vraie clé DeepL** (aucune fournie pendant le
  développement) : à vérifier avant la première exécution réelle.

## Limites connues (à arbitrer, pas des bugs)

- **Pas de pagination ni de recherche** sur les listes (Événements, Contacts,
  etc.) : acceptable au volume actuel d'une association, à revoir si le
  volume de données grossit significativement.
- **Pas de tests d'intégration** (requêtes HTTP réelles contre une base de
  test) : seuls des tests unitaires existent (73, sur l'authentification,
  l'autorisation, la validation et le limiteur de tentatives), faute de
  base Postgres de test disponible dans cet environnement de
  développement.
- **Limiteur de tentatives de connexion en mémoire** (`src/lib/limiteur.ts`)
  : efficace sur un serveur unique, mais se réinitialise à chaque
  redémarrage et ne protège pas plusieurs instances derrière un répartiteur
  de charge. À remplacer par un compteur partagé (Postgres/Redis) si
  l'application tourne un jour sur plusieurs instances.

## Développement local

```bash
cp .env.example .env
docker compose up
```

`docker compose up` démarre Postgres, attend qu'il soit prêt (healthcheck),
applique automatiquement les migrations (service `migrate`, qui tourne une
fois puis s'arrête), puis démarre l'application seulement une fois les
migrations terminées avec succès.

Les migrations SQL versionnées sont dans `drizzle/`, générées avec
`npm run db:generate` à chaque évolution du schéma (`src/db/schema.ts`,
`src/db/schema-metier.ts`). Une migration déjà appliquée n'est jamais
modifiée ; toute évolution ultérieure du schéma donne lieu à une nouvelle
migration (modifications additives, sans suppression de données).

Pour lancer l'application directement avec `npm run dev` (hors Docker), il
faut un Postgres accessible localement et appliquer les migrations à la main
avec `npm run db:migrate`.

`DB_PASSWORD` et `SESSION_SECRET` sont obligatoires (`docker compose up`
refuse de démarrer sans eux) : copiez `.env.example` vers `.env` et changez
les valeurs par défaut avant tout déploiement réel.

### Premier compte administrateur

L'application n'a volontairement aucune inscription publique : il n'existe
donc, après une installation neuve, aucun compte pour se connecter. Créez le
premier administrateur avec :

```bash
ADMIN_EMAIL=vous@exemple.fr ADMIN_MOT_DE_PASSE="un mot de passe long" \
  DATABASE_URL=postgres://midaserp:changeme@localhost:5432/midaserp \
  npm run db:creer-admin
```

Rejouer la commande avec le même email met à jour son mot de passe (utile en
cas d'oubli). `npm run db:seed` peuple la grille tarifaire du registre
central (`paliers_tarifs`) ; à lancer une fois après les migrations.

Une fois connecté, cet administrateur gère tous les autres comptes
(gestionnaire, mc, artiste) directement dans l'application, page
"Utilisateurs" : création, rôle, mot de passe, activation/désactivation.
Un garde-fou empêche de supprimer ou désactiver le dernier administrateur
actif, pour ne jamais se retrouver bloqué hors de l'application.

## API publique

Permet à un outil tiers de lire ou d'écrire dans MIDAS en dehors de
l'interface (décidé suite à l'intégration WhatsApp, pour couvrir aussi
d'autres intégrations futures).

- **Authentification** : jeton Bearer, pas de session. Un administrateur
  crée une clé depuis l'écran "API publique" (`/parametres-api`), qui
  l'enregistre au registre central (`POST /api/cles-api`, table
  `clesApi`) ; le secret n'est affiché qu'une fois, jamais stocké en
  clair (même hachage que les mots de passe). L'outil tiers échange
  ensuite ce secret contre un jeton de courte durée (1h) via
  `POST /api/cles-api/jeton`, signé par le registre central (clé privée
  Ed25519, `API_PUBLIQUE_CLE_PRIVEE`) et vérifié localement par chaque
  conteneur client (clé publique, `API_PUBLIQUE_CLE_PUBLIQUE`, injectée à
  la provision), sans appel réseau par requête (même tolérance à
  l'indisponibilité du registre que D13).
- **Scopes** : liste fermée `table:droit` (ex. `evenements:lecture`), voir
  `src/lib/api-publique-scopes.ts`. Une clé ne peut demander que les
  scopes de cette liste, vérifiée à la création et à chaque appel
  (`estAutoriseParScope`, `src/lib/autorisation.ts`).
- **Périmètre v1**, volontairement restreint : Événements et Billets en
  lecture/écriture, Lieux en lecture seule, Contacts en lecture seule
  (données personnelles, à n'accorder qu'aux intégrations qui en ont
  réellement besoin). Non exposées pour l'instant : Utilisateurs,
  Paiements, Mouvements, Financements, Adhérents, Cotisations, Budget,
  Consentements, Documents, Questionnaires.
- **Documentation** : `GET /api/public/docs` sert un document OpenAPI 3.1
  généré depuis les schémas zod existants (`z.toJSONSchema`, natif à Zod
  v4), donc toujours synchronisé avec les schémas de validation réels.
- **Versionnement** (D1, demande de MAJ v1) : chemin canonique
  `/api/public/v1/*`. L'ancien chemin non versionné (`/api/public/*`,
  sans `v1`) reste un alias actif (simple ré-export des handlers de
  `v1/`, aucune logique dupliquée) pour ne pas casser les clés API déjà
  émises ; il sera retiré lors d'une prochaine version majeure,
  annoncée à l'avance via `GET /api/public/docs`.
- **Demandes de mise à jour ou d'amélioration** : `POST
  /api/public/demandes-amelioration`, ouvert à tout rôle interne et à
  toute clé API valide quel que soit son scope (table `demandesAmelioration`,
  même logique d'ouverture que le suivi d'erreurs). Lecture et traitement
  réservés au rôle "editeur".
- **Non fait dans cette première version**, à ajouter avant un usage à
  fort volume : limitation de débit par clé (prévoir de réutiliser le
  principe de `src/lib/limiteur.ts`, paramétrée par palier ou par une
  valeur fixe) et révocation immédiate des jetons déjà émis (aujourd'hui,
  un jeton révoqué reste valide jusqu'à son expiration, au plus 1h).
- **Lacune préexistante constatée en marge de ce chantier** : les secrets
  réservés au registre central (`BREVO_QUOTA_CLE_INTERNE`,
  `STRIPE_WEBHOOK_SECRET`) ne sont déclarés dans aucun des fichiers
  `docker-compose*.yml` du dépôt, donc pas transmis au conteneur tel que
  ce dépôt est câblé aujourd'hui ; probablement injectés autrement en
  production (hors de ce dépôt), mais à vérifier. `API_PUBLIQUE_CLE_PRIVEE`
  (nouveau, même statut que ces deux secrets) n'a pas non plus été ajouté
  à `docker-compose.yml`, par cohérence avec ce qui existait déjà plutôt
  que pour combler la lacune dans ce chantier.

## Versionnement et migrations sans coupure

(D1, demande de MAJ v1) Deux règles pour qu'une mise à jour (nouveau
conteneur `app`/`worker`/`cron` déployé par-dessus l'ancien, voir
`docker-compose.yml`) n'interrompe jamais une session utilisateur active
pendant la bascule :

- **API versionnée** : toute route destinée à un appelant externe (API
  publique par clé) vit sous un préfixe de version explicite
  (`/api/public/v1/*`). Un changement incompatible (suppression d'un
  champ, changement de type, etc.) se fait en ajoutant `/api/public/v2/*`
  à côté, jamais en modifiant `v1` sur place ; `v1` continue de répondre
  tant qu'une clé l'utilise encore.
- **Migrations en « expand/contract »**, jamais destructives en un seul
  déploiement :
  1. **Expand** : la migration n'ajoute que des colonnes/tables
     nullables ou à valeur par défaut, jamais de `DROP COLUMN`,
     `RENAME COLUMN`/`RENAME TABLE`, ni de changement de type sur une
     colonne existante. Le code applicatif déployé juste avant doit
     pouvoir continuer de tourner sans erreur sur le nouveau schéma (il
     ignore simplement la colonne qu'il ne connaît pas encore) : c'est
     ce qui permet au conteneur `migrate` (qui tourne avant que le
     nouveau `app` démarre, pendant que l'ancien `app` sert encore les
     requêtes en cours) de ne jamais casser une session active.
  2. **Contract** (une mise à jour ultérieure, une fois l'ancien code
     plus du tout en service) : une migration séparée peut alors retirer
     une colonne devenue inutile. Jamais dans la même migration que
     l'ajout.
  - `drizzle-kit migrate` applique les migrations dans l'ordre de leur
    numéro de fichier et ne revient jamais en arrière automatiquement :
    une migration poussée doit donc être testée comme rejouable sans
    risque (voir aussi `src/scripts/archiver-donnees.ts`, qui suit déjà
    ce principe en déplaçant plutôt qu'en supprimant).
  - Aucune suppression de données dans ce chantier ni dans les
    précédents (corbeille/soft delete, archivage) : cette règle
    « expand/contract » formalise une pratique déjà suivie par toutes
    les migrations existantes (`drizzle/0001` à `drizzle/0023`).

## Déploiement : un conteneur et une base par client

Décision confirmée : chaque client (y compris au palier gratuit) a son
propre conteneur applicatif et sa propre base Postgres, routés par
sous-domaine (`nomduclient.midaserp.com`) via un reverse-proxy partagé
(Traefik). Aucune donnée n'est jamais partagée entre clients au niveau de
la base : l'isolation se fait par l'infrastructure, pas par un filtre
applicatif, donc aucun risque d'oubli de filtre entre clients.

1. Une fois par VPS : suivre `infra/README.md` pour démarrer Traefik.
2. Pour chaque nouveau client, après avoir pointé son sous-domaine en DNS :
   ```bash
   scripts/provisionner-client.sh nomduclient "mot-de-passe-db" "secret-session"
   ```
   démarre son conteneur + sa base, applique les migrations, et expose
   `https://nomduclient.midaserp.com` (certificat TLS automatique).
3. Créer son premier administrateur (voir ci-dessus), en pointant
   `DATABASE_URL` sur la base de ce client précis.

`scripts/arreter-client.sh nomduclient` arrête un client (la base est
conservée dans son volume Docker, pas supprimée).

## Résilience en production

Trois mécanismes, additifs et sans suppression physique de données :

### Corbeille et soft delete

Les 13 entités métier principales (contacts, événements, lieux, artistes,
billets, paiements, mouvements, échéances, financements, adhérents,
cotisations, budget, matériel) ne sont plus jamais supprimées physiquement
depuis l'interface : `DELETE /api/<entité>/<id>` pose `supprime_le` (voir
`retirerParId` dans `src/lib/api.ts`) plutôt que de retirer la ligne. Les
listes (`GET /api/<entité>`) filtrent automatiquement ces lignes.

La page `/corbeille` (réservée au rôle administrateur) liste toutes les
lignes retirées, tous droits confondus, et permet de les restaurer
(`POST /api/corbeille/<entité>/<id>/restaurer`). Passé 30 jours, le script
nocturne `src/scripts/archiver-donnees.ts` (conteneur `cron`, 3h30) les
déplace vers le schéma Postgres `archives` plutôt que de les supprimer :
aucune donnée ne disparaît jamais, y compris après l'expiration de la
corbeille. Le même script peut aussi archiver les paiements/mouvements
actifs trop anciens pour préserver la vitesse des requêtes courantes, si
`ARCHIVAGE_ECRITURES_ANCIENNES_ANNEES` est configuré (désactivé par
défaut).

Documents (factures, contrats...) avaient déjà leur propre retrait logique
(`retireLe`/`retireParId`) avant ce chantier : inchangé, pas dans la
corbeille générique.

### Rate limiter

`src/middleware.ts` applique un plafond de requêtes par minute et par IP
sur `/api/*`, en mémoire du processus (pas de Redis, cohérent avec un
conteneur par client). Seuils plus stricts sur l'authentification et les
clés API publiques que sur le reste de l'API. Renvoie 429 avec un en-tête
`Retry-After` au-delà du plafond.

### File d'attente résiliente et mode dégradé

`src/lib/file-attente.ts` expose une file d'attente partagée (pg-boss, une
file dans Postgres — pas de conteneur supplémentaire par client), traitée
par le nouveau conteneur `worker` (voir `docker-compose.yml`, cible
`worker` du Dockerfile). Plusieurs chantiers s'y branchent, chacun avec
son propre type de tâche (`<domaine>.<action>`, enregistré dans
`src/workers/index.ts`).

`src/lib/resilience/appel-resilient.ts` encapsule un appel à un service
tiers : en cas d'échec immédiat (service indisponible), la tâche est
replanifiée et rejouée automatiquement par le worker (avec repli
exponentiel) au lieu de faire échouer la requête de l'utilisateur. Déjà
appliqué à l'envoi en signature électronique (Universign) : un document
passe à `en_attente_envoi` plutôt que d'échouer, et l'utilisateur est
informé que l'envoi aura lieu automatiquement.

## Changelog intégré ("Nouveautés") et Health Score

(D : réversibilité et exploitation, demande de MAJ v1)

- **Widget "Nouveautés"** (barre de navigation, tout rôle) : contenu
  éditorial bundlé avec le code (`src/lib/nouveautes.ts`, mis à jour par
  l'éditeur à chaque version), pas appelé depuis le registre central —
  continue de fonctionner même si celui-ci est injoignable. Un point
  d'alerte s'affiche tant que l'utilisateur n'a pas ouvert le panneau
  depuis la dernière version (`nouveautes_vues`, une ligne par
  utilisateur).
- **Health Score hebdomadaire par client** (choix structurant confirmé :
  calculé côté registre central, pas par organisation interne au
  conteneur — le modèle actuel n'a pas de multi-tenance logique, voir
  "Déploiement" ci-dessus). Chaque conteneur client calcule son activité
  de la semaine écoulée (`src/scripts/signaler-activite.ts`, cron du
  lundi 5h) — nombre d'enregistrements créés sur les tables qui
  reflètent un usage réel (Événements, Billets, Contacts, Lieux,
  Artistes, Documents, Questionnaires ; pas de suivi de connexion
  existant dans le modèle actuel) — et la remonte à
  `POST /api/sante/activite` (même tolérance D13 que
  `/api/licence/verifier`). Le registre calcule et stocke le score
  (`activite_hebdomadaire`, table du registre), comparé à la moyenne des
  4 semaines précédentes DE CE client (`src/lib/sante.ts`), visible sur
  `/sante` (rôle "editeur").

## Export global (réversibilité complète)

(D : attendre la file pg-boss partagée plutôt qu'en créer une quatrième,
confirmé — trois autres chantiers en parallèle en avaient besoin au même
moment, voir `src/lib/file-attente.ts`)

- `POST /api/export-global` (administrateur) crée une ligne
  `exports_globaux` et planifie la tâche `metier.export_global`, traitée
  par le worker (`src/lib/export-global.ts`) sans jamais bloquer la
  requête.
- L'archive (`.zip`) contient : `data/<table>.json` et `data/<table>.csv`
  pour chaque table métier du conteneur (hash de mot de passe masqué),
  `pieces-justificatives/<id>.<ext>` pour chaque document GED retrouvé sur
  le volume `documents_data`, et un `manifeste.pdf` (récapitulatif,
  généré avec `pdfkit`) listant le contenu et les pièces introuvables le
  cas échéant (jamais bloquant, juste signalé).
- Téléchargement via `GET /api/export-global/[id]/telecharger?jeton=...`,
  volontairement sans session (lien transmissible à un tiers, ex. un
  expert-comptable) : le jeton (aléatoire, 256 bits) est le seul contrôle
  d'accès, valable 7 jours (`expire_le`), sans jamais supprimer l'archive
  elle-même.
- **Lacune préexistante comblée en marge de ce chantier** : le volume
  Docker `documents_data` (GED) n'existait dans aucun
  `docker-compose*.yml`, alors que `src/lib/documents-stockage.ts` le
  mentionnait déjà en commentaire ; sans lui, "worker" n'aurait jamais pu
  relire les documents déposés par "app" pour les joindre à l'export.
  Ajouté ici (`docker-compose.yml`), par nécessité directe de ce
  chantier plutôt que pour combler la lacune en elle-même.

## Bac à sable (démonstration/formation)

Provisionné comme un client de plus (données entièrement fictives,
réinitialisées chaque nuit à 4h) :

```bash
scripts/provisionner-bac-a-sable.sh "mot-de-passe-db" "secret-session"
```

Identifiants de démonstration (fixes, jamais utilisés en production) :
`admin@exemple-sandbox.fr` / `bac-a-sable-demo-1234`. Le jeu de données
(`src/db/seed-bac-a-sable.ts`) est entièrement inventé (noms, e-mails en
`@exemple-sandbox.fr`) : aucune donnée personnelle réelle.

`BAC_A_SABLE=true` est la seule condition qui déclenche la réinitialisation
nocturne (`src/scripts/reinitialiser-bac-a-sable.ts`) : absente ou
différente de `"true"` sur un client réel, par défaut, pour qu'aucun
client ne puisse être vidé par erreur.
