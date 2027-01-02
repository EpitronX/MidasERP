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

## Statut de livraison

- **État : v1.0.0 LIVRÉE (2027-01-02)** — tag `v1.0.0` poussé + GitHub Release publiée + CI verte ×9 sur HEAD `63a74bb` (4f70309 corrigé) + e2e 3/3 + tests 1595+ PASS (1628 collectés, 127 fichiers).
- **Addendum v1.0.1 (2027-01-02, post-livraison)** : campagne P0/P1 corrective livrée (idempotence webhook Stripe, unité monétaire centimes↔euros, atomicité/prorata, anti-surréservation, rate limit jeton public, intégration tests débloquée). Gates rapportés R23-vérifiés : CI principale verte (streak depuis run 218, dont runs 243/d876c0a et 241/48bc942) + Integration Tests run 18 **vert (premier de l'histoire)** + e2e 3/3. RSI5 re-validation : **86/100** sur zones re-auditées (38→86, NON validé R18 < 100) — résiduels ouverts (F5-01/F5-03/F6/F7, RSI5-R1/R2, 24 pending-approvals). Détail : addendum `docs/rapport-livraison-v1.0.0.md` § « Addendum v1.0.1 ».
- Release : https://github.com/EpitronX/MidasERP/releases/tag/v1.0.0
- Références : `docs/release-notes-v1.0.0.md`, `docs/rapport-livraison-v1.0.0.md`, `TERMINE.md`, `docs/livraison-checklist-operateur.md`.

## Indicateur d'avancement de diffusion (27/12/2026)

Suivi de la diffusion d'un événement sur les plateformes d'annonce
(HelloAsso, Google Calendar, OpenAgenda, JDS, Infolocale, COZE, Linktree,
plus Presse et Affichage en optionnel) : liste des plateformes paramétrable
(`diffusionPlateformes`), une ligne de diffusion par événement × plateforme
(`diffusion`), colonnes dérivées calculées à la lecture (jamais stockées :
`src/lib/diffusion-calcul.ts`) — avancement ("3/7"), pourcentage, état (À
commencer / En cours / Complète / En retard), échéance (date de l'événement
− 14 jours), J-restants. Badge coloré sur l'écran Événements (clic = ouvre la
fiche de diffusion), bloc "Diffusion des prochaines dates" sur /pilotage
avec compteurs et lien "Voir les retards". "Communication lancée" reste une
case manuelle ; elle passe automatiquement à Oui quand l'indicateur devient
"Complète", sauf si `communicationForcee` a été posée (l'écran affiche alors
"N/A"). Migration additive (`drizzle/0022_ajoute_diffusion.sql`), rien
supprimé ; `npm run db:init-diffusion` pose les 9 plateformes par défaut et
crée les lignes manquantes pour les événements déjà existants, de façon
réexécutable sans risque.

Décisions prises pour cette version (D1 à D5, à confirmer) : liste des
plateformes paramétrable plutôt que fixe ; entité Diffusion séparée plutôt
que des colonnes à cocher sur Événements ; livraison à la fois ici et en
module Apps Script pour le classeur Sheets encore en production ; alertes
J-30/J-21/J-14/J-7/J-0 affichées dans le tableau de bord uniquement, sans
e-mail automatique dans cette version ; voir le fil de discussion du projet
pour le détail.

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
- D18/D21/D22 : **5 segments** (`association`, `pme`, `tiers_lieu`,
  `auto_entrepreneur`, `comedy_clubs` — migration 0037, enums alignés
  registre↔conteneur, seed 20 paliers) × 4 paliers (Essentiel, Pro, Custom,
  Découverte). Tarification association vs PME conservée ; **grilles provisoires
  tiers_lieu/auto_entrepreneur/comedy_clubs (réplique association) + plafonds
  SAV proposés — à valider opérateur** (voir `docs/mapping-segments.md`).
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

## Chatter (collaboration interne façon Odoo)

Décidé par qcm (choix D-CHAT1/D-CHAT2) : fil d'activité et commentaires
internes, posé sur les 5 fiches métier principales dès cette version
(contacts, adhérents, artistes, événements, paiements) plutôt que sur une
seule, le schéma actuel n'ayant pas de devis/commandes.

- Composant générique `src/components/chatter/chatter.tsx`, branché sur
  chaque fiche via une clé polymorphe `entiteType` + `entiteId`
  (`chatter_messages`, voir `src/lib/chatter.ts` pour la liste fermée des
  5 types couverts et leur association à la table de droits existante :
  le chatter d'une fiche suit le droit déjà accordé sur cette fiche,
  lecture pour voir le fil, écriture pour y poster).
- **Mentions `@utilisateur`** : jeton `@[Nom](id)` inséré via la liste
  déroulante au moment de la saisie (jamais un `@nom` libre, impossible à
  résoudre de façon fiable en cas d'homonymes). Chaque mention crée une
  ligne `chatter_mentions`, affichée dans `/notifications` (nouvel encart
  "Mentions", à côté des préférences push existantes) et déclenche un
  envoi push direct (`notifierMention`, `src/lib/push.ts`) : contrairement
  aux catégories "financier"/"billetterie", pas de préférence
  désactivable, être mentionné attend une réponse.
- **Pièces jointes** : stockage dédié `stockage/chatter` (volume
  `chatter_data`), distinct de la GED et non soumis à ses plafonds par
  palier — fonctionnalité de base, pas une option payante. Mêmes formats
  acceptés que la GED (pdf, jpeg, png), 10 Mo par fichier.
- **Non couvert** : pas de notification WhatsApp pour une mention (le
  canal WhatsApp existant reste réservé aux alertes financières/support,
  voir "Notifications WhatsApp").

## Sauvegardes chiffrées

Décidé par qcm : sauvegarde quotidienne de la base de données et des
fichiers (photos vitrine, documents GED, pièces jointes du chatter),
chiffrée avant envoi vers un stockage objet compatible S3.

- `scripts/sauvegarde-chiffree.sh` (service Docker `sauvegarde`, `crond`
  d'Alpine, exécution à 2h chaque nuit) : `pg_dump` au format `custom`,
  archive `tar` des volumes de fichiers, chiffrement avec
  [age](https://age-encryption.org) par clé publique seule (ce conteneur
  n'a jamais besoin de la clé privée de déchiffrement), puis envoi avec
  `aws s3 cp --endpoint-url` (compatible avec tout hébergeur S3 : OVH,
  Scaleway, Backblaze, AWS...).
- Variables requises : `SAUVEGARDE_AGE_CLE_PUBLIQUE`,
  `SAUVEGARDE_S3_ENDPOINT`, `SAUVEGARDE_S3_BUCKET` (+ `_REGION`,
  `_ACCESS_KEY_ID`, `_SECRET_ACCESS_KEY` selon l'hébergeur) — voir
  `.env.example`. Sans elles, le service ne fait rien chaque nuit (même
  logique que le service `cron` existant).
- Générer la paire de clés avec `age-keygen -o cle-privee.txt` ; garder
  `cle-privee.txt` hors de ce conteneur (coffre de l'association) : sans
  elle, une sauvegarde n'est plus récupérable. `SAUVEGARDE_AGE_CLE_PUBLIQUE`
  est la ligne "# public key:" affichée par `age-keygen`.
- **Rotation** volontairement non scriptée ici (pas de suppression
  automatique, cohérent avec le principe retenu partout ailleurs dans
  l'application) : configurer une règle de cycle de vie côté bucket
  (ex. suppression après 90 jours) plutôt qu'un script qui efface.
- **Corrigé au passage** : les volumes `documents_data` (GED) et
  `chatter_data` (chatter) étaient absents de `docker-compose.yml` alors
  que `src/lib/documents-stockage.ts` documentait déjà un volume dédié —
  les documents créés avant ce correctif survivent au conteneur tant qu'il
  n'est pas recréé, mais le correctif évite qu'un redéploiement les perde.
- **Non testé avec un vrai stockage S3 ni une vraie clé age** (aucun
  fourni pendant le développement) : à vérifier avant la première
  exécution réelle.

## RGPD : anonymisation et conservation

Rappel du cadrage retenu dans le thread "Cadrer la conformité RGPD et les
consentements" (résolu le 26/12), complété ici pour l'adresse postale.

- `POST /api/contacts/[id]/anonymiser` (droit à l'effacement, article 17) :
  efface nom, e-mail, téléphone et désormais adresse (`src/lib/
  anonymisation-contact.ts`) ; l'id et les liens vers adhésions, billets et
  paiements restent intacts, ces tables ne stockant déjà aucune donnée
  personnelle du contact, seulement sa clé — l'intégrité des écritures
  comptables (conservation légale de 10 ans) n'est donc jamais affectée
  par une anonymisation.
- `GET /api/contacts/[id]/export` (droit à la portabilité, article 20)
  inclut désormais l'adresse dans la fiche contact exportée.

## Noyau comptable & conformité (v1.0.0)

- **Grand Livre immuable** (migration 0038, `audit_log` append-only HMAC, trigger anti-UPDATE/DELETE, verrouillage optimiste `version`) + écritures comptables traçables.
- **Prorata ASC 606 / NF525** (migration 0040, `ecritures_prorata`) : traçabilité prorata (additive). Voir dette connue pour points de consolidation.
- **SEPA pain.001/pain.008 + Chorus Pro** : génération XML ISO 20022 (XSD), envoi asynchrone (file Postgres + cron), réconciliation webhook, dégradation silencieuse si non configuré.
- **Idempotence API** : en-tête `Idempotency-Key`, table `clefs_idempotence` (migration 0039) + middleware `withIdempotence` sur routes mutantes.
- **Sécurité transport/en-têtes** : CSP stricte à nonce + HSTS (HTTPS), headers sécurité (`X-Frame-Options: DENY`, exception `/widget` ; caméra uniquement `/billets/scan`).
- **Chiffrement sensible** : AES-256-GCM pour données sensibles (IBAN / clés) au repos applicatif.
- **API publique v1** : jetons Bearer signés Ed25519 (échange secret → jeton 1h), scopes fermés `table:droit`, rate-limit, révocation synchronisée (fenêtre bornée), OpenAPI 3.1 (`/api/public/docs`). Pagination API livrée sur `GET /api/evenements` et `GET /api/billets`.
- **Migrations** : chaîne versionnée **0000 → 0040** (0033 absent réconcilié, journal idx 33, snapshot 0034 tracké) — additive uniquement, `npm run check:migrations` PASS.

## Limites connues (à arbitrer, pas des bugs)

- **Pagination/recherche UI** : absente sur la plupart des listes UI (Contacts, etc.). Pagination API livrée sur `GET /api/evenements` et `GET /api/billets` (`page`/`limit`, réponse `{data,total,page,limit}`) ; à généraliser.
- **Tests d'intégration limités** (2 fichiers sous `src/integration/`, Testcontainers/Postgres réel, `npm run test:integration`) : couverture principalement unitaire (`npm test`, Vitest, hors `src/integration/**`). **Référence v1.0.0 : 1595+ tests PASS (1628 collectés) / 127 fichiers** (CI verte ×9 sur HEAD `63a74bb` ; e2e 3/3). Chiffre antérieur daté (1 436 / 45 échecs locaux) remplacé.
- **Limiteur de tentatives de connexion = Postgres `rate_limit_counters`** (migration 0035, API async, multi-instance, fail-open documenté si DB indispo) : persistant, dégradation silencieuse si la base est injoignable.
- **Dette P0/P1 connue (v1.0.0, à traiter avant/après go-live)** : P0 — idempotence webhook Stripe `invoice.paid`/`checkout.session.completed` (`src/app/api/stripe/webhook/route.ts`), unité monétaire ledger/prorata incohérente (risque ×100, `src/lib/ledger.ts`), `creerEcritureProrata` non transactionnel + sans trace `ecritures_prorata`, anti-sur-réservation non branchée sur `POST /api/billets`. P1 — rate limit jeton public `/api/cles-api/jeton`, immuabilité DB 0038 (trigger/UNIQUE) à renforcer, validation inline R22 formulaires, révocation session en mémoire (volatile), rate limit login fail-open. **Détail complet (fichier:ligne, mitigations) : `docs/rapport-livraison-v1.0.0.md` §6 « Dette connue post-v1.0.0 » + `TERMINE.md`.**
- **Clés réelles non testées** : Stripe, DeepL, Brevo, S3/age — vérifier en mode test avant go-live ; dégradation silencieuse si absentes.
- **Secrets central-only hors Compose** : `BREVO_QUOTA_CLE_INTERNE`, `API_PUBLIQUE_CLE_PRIVEE`, `STRIPE_WEBHOOK_SECRET` absents de `docker-compose*.yml` (injection hors Compose obligatoire, lacune documentée).
- **Grilles 3 segments provisoires** : `auto_entrepreneur`, `comedy_club`, `autre` = réplique `association` (validation métier opérateur requise).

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

> **Note** : `npm run db:seed` est idempotent (upsert paliers + réutilisation
> compte Brevo par nom, plus de doublon/UUID régénéré). À lancer une fois
> par base neuve par précaution.

## Tests de non-régression (Playwright)

En plus des tests unitaires (`npm test`, Vitest), des tests Playwright
(`npm run test:e2e`) couvrent de bout en bout, dans un vrai navigateur
(Chromium), les parcours métiers critiques :

- Connexion (identifiants valides et invalides).
- Événement puis vente d'un billet pour cet événement : le flux qui génère
  les recettes de l'association.

Voir `e2e/`. `e2e/global-setup.ts` applique les migrations puis crée un
compte administrateur de test (jamais de données réelles, voir
`e2e/fixtures.ts`) contre la base pointée par `DATABASE_URL` ; utilisez
toujours une base dédiée aux tests, jamais celle d'un client réel.
`playwright.config.ts` démarre l'application buildée (`npm run build` puis
`npm run start`) sur un port dédié (3100 par défaut, `PORT_E2E`).

```bash
DATABASE_URL=postgres://midaserp:changeme@localhost:5432/midaserp_e2e \
  SESSION_SECRET="un secret de test" \
  npx playwright install --with-deps chromium && \
  npm run build && npm run test:e2e
```

La CI (`.github/workflows/ci.yml`, job `e2e`) lance une base Postgres de
service dédiée, jetable à chaque run. D'autres parcours (adhésion, paiement
artiste) pourront s'ajouter au même dossier `e2e/` au fil des prochains
chantiers.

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
- **Demandes de mise à jour ou d'amélioration** : `POST
  /api/public/demandes-amelioration`, ouvert à tout rôle interne et à
  toute clé API valide quel que soit son scope (table `demandesAmelioration`,
  même logique d'ouverture que le suivi d'erreurs). Lecture et traitement
  réservés au rôle "editeur".
- **Rate limiting par clé API** : lecture 120 req/min, écriture 30 req/min
  (Postgres `rate_limit_counters`, fail-open) + **quota licence 600 req/min
  en DB** (table `abonnements.plafond_api_publique_par_minute`).
- **Révocation jetons synchronisée** registre→conteneurs : sync delta TTL 5 min
  + grâce 5 min → exposition résiduelle ~10 min (au lieu de 1 h), fail-closed
  borné.
- **Lacune préexistante constatée en marge de ce chantier** : les secrets
  réservés au registre central (`BREVO_QUOTA_CLE_INTERNE`,
  `STRIPE_WEBHOOK_SECRET`) ne sont déclarés dans aucun des fichiers
  `docker-compose*.yml` du dépôt, donc pas transmis au conteneur tel que
  ce dépôt est câblé aujourd'hui ; probablement injectés autrement en
  production (hors de ce dépôt), mais à vérifier. `API_PUBLIQUE_CLE_PRIVEE`
  (nouveau, même statut que ces deux secrets) n'a pas non plus été ajouté
  à `docker-compose.yml`, par cohérence avec ce qui existait déjà plutôt
  que pour combler la lacune dans ce chantier.

## Déploiement : un conteneur et une base par client

> **Références v1.0.0 (source de vérité déploiement)** : `docs/livraison-checklist-operateur.md` (checklist opérateur), `docker-compose.prod.yml` (stack prod), `TERMINE.md` (état livraison/dette), `docs/guide-livraison-demo.md`, `docs/runbook-deploiement-prod.md`, `docs/guide-demo.md`. Provisioning client : `scripts/provisionner-client.sh <sous-domaine> <client-id>`.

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

## Scaling horizontal et haute disponibilité (pour un même client)

Le scaling horizontal vise plusieurs répliques de l'application **pour un
même client**, jamais la mutualisation d'une base ou d'un stockage entre
clients (contraire à l'isolation physique ci-dessus). Chaque client garde
son propre Postgres, son propre MinIO et, si utilisé, son propre Redis,
tous internes à son projet Docker Compose (`client-nomduclient`), jamais
exposés au reverse-proxy ni partagés avec un autre client.

Ce qui rend plusieurs répliques possibles, déjà en place :

- **Sessions déjà sans état serveur** (`src/lib/auth.ts`) : jeton HMAC
  signé, rien à synchroniser entre répliques.
- **Compteur anti-bruteforce partagé sur Postgres**
  (`src/lib/limiteur.ts`, table `rate_limit_counters`, fail-open).
- **GED sur MinIO/S3** (`src/lib/documents-stockage.ts`) plutôt que sur le
  disque du conteneur (avec repli sur le volume local si `MINIO_ENDPOINT`
  est absent) : n'importe quelle réplique peut servir n'importe quel
  document.
- **Cache Redis pour la page vitrine publique à fort trafic**
  (`src/lib/cache-redis.ts`, 30 s par page) : best-effort, une panne Redis
  ne bloque jamais l'affichage, juste son cache.
- **Webhook de signature électronique (Universign) découplé dans un
  worker** (`src/lib/file-attente.ts`, `src/scripts/worker.ts`, service
  `worker`), piloté par pg-boss sur le Postgres déjà présent (pas de
  nouvelle dépendance d'infra pour la file) : le téléchargement du PDF
  signé et son enregistrement se font hors de la requête HTTP entrante,
  scalables indépendamment du serveur web.

Photos de pages publiques (`uploads_data`), binaires WASM des modules du
store (`wasm_modules_data`) et pièces jointes du chatter (`chatter_data`)
restent sur des volumes Docker locaux : à migrer vers MinIO/S3 si le
multi-répliques devient nécessaire pour ces usages précis (pas demandé à
ce jour).

Pour démarrer plusieurs répliques du serveur web d'un client existant :

```bash
docker compose -p client-nomduclient \
  -f docker-compose.yml -f docker-compose.prod.yml \
  up -d --scale app=3
```

Traefik répartit déjà le trafic entre toutes les répliques du service `app`
qui partagent le même label de routage (découverte automatique par les
labels Docker, voir `infra/README.md`) ; aucune session collante
("sticky session") n'est nécessaire puisque rien n'est gardé en mémoire
d'une requête à l'autre. Le service `worker` peut être scalé séparément
(`--scale worker=2`) si le volume de tâches différées le justifie un jour,
sans toucher au nombre de répliques web.

Resterait, hors du périmètre de ce chantier : une haute disponibilité de
Postgres lui-même (réplication physique), hors de portée d'un conteneur
unique par client.

## Observabilité

Suivi des erreurs applicatives et des lenteurs API, en plus du suivi
d'erreurs maison existant (table `erreurs_application`, page `/erreurs`,
réservée à l'équipe MIDAS) qui reste la référence consultée au quotidien.
Ce suivi technique vient en complément, pour corréler automatiquement les
lenteurs API ou erreurs de code avec les frictions utilisateur remontées
par le chantier d'analyse UX (OpenReplay).

- **Backend** : [GlitchTip](https://glitchtip.com) auto-hébergé (licence
  MIT), compatible avec le SDK JavaScript Sentry sans changement de code.
  Choisi plutôt que Sentry self-hosted officiel, qui demande environ 14 à
  16 Go de RAM et 4 coeurs rien que pour son propre socle (Kafka,
  ClickHouse, Snuba...) — largement au-delà du VPS mutualisé de ce
  projet — alors que GlitchTip tient avec 256 à 512 Mo de RAM.
- **Instance** : une seule instance centrale pour tous les clients MIDAS
  ERP (comme le registre central), avec un projet GlitchTip par client
  déployé. Démarrage (une fois par VPS, à côté de `infra/` et d'un
  éventuel `docker-compose.openreplay.yml`) :
  ```bash
  GLITCHTIP_SECRET_KEY=$(openssl rand -hex 32) GLITCHTIP_DB_PASSWORD=... \
    GLITCHTIP_DOMAINE=observabilite.midaserp.com \
    docker compose -p midaserp-observabilite \
    -f docker-compose.observabilite.yml up -d
  ```
  Puis créer un projet (et son DSN) par client depuis l'interface
  GlitchTip, et renseigner, côté conteneur de ce client,
  `SENTRY_DSN`/`NEXT_PUBLIC_SENTRY_DSN` (voir `.env.example`).
- **SDK** : `@sentry/nextjs`, initialisé côté serveur
  (`src/sentry.server.config.ts`, branché par `src/instrumentation.ts`) et
  côté client (`src/instrumentation-client.ts`). Capture les erreurs non
  interceptées (serveur et client, additif à `src/lib/erreurs.ts`) et les
  traces de performance (latence des appels API). Sans DSN configuré, le
  SDK reste un no-op : aucune installation de GlitchTip n'est requise pour
  faire tourner un conteneur client.
- **RGPD** : par défaut, le SDK ne joint ni IP, ni cookies, ni en-têtes aux
  évènements envoyés. Pas de rejeu de session ici (Session Replay Sentry
  désactivé) : le rejeu de session est déjà couvert côté UX par OpenReplay,
  pour éviter un double enregistrement.
- **Corrélation avec OpenReplay** : `src/instrumentation-client.ts` écoute
  un évènement `midas:openreplay-session-pret` (à déclencher par le
  chantier OpenReplay une fois sa session démarrée) pour taguer les
  évènements Sentry avec l'identifiant de session OpenReplay — voir le
  commentaire dans ce fichier et
  [l'intégration officielle OpenReplay ↔ Sentry](https://docs.openreplay.com/en/integrations/sentry).
- **Limite connue** : pas d'upload des source maps de production vers
  GlitchTip pour l'instant (pile d'appel potentiellement minifiée) ; à
  ajouter via `withSentryConfig` une fois l'authentification GlitchTip en
  place côté CI, si le besoin de piles lisibles en production se confirme.

## Feature flags (Unleash)

Pour déployer une amélioration UI progressivement (plutôt qu'à tous les
clients d'un coup), une instance Unleash (open-source, auto-hébergée) est
partagée par l'éditeur entre tous les clients, même principe que le
registre central : ce n'est pas une donnée propre à un client, donc une
seule instance suffit (voir `infra/docker-compose.yml`, services `unleash`
et `unleash-db`, démarrés une fois par VPS avec Traefik).

- **Utilisation côté code** : `fonctionnaliteActive("nom-du-flag")`
  (`src/lib/feature-flags.ts`). Renvoie toujours `false` si `UNLEASH_URL`
  n'est pas défini ou si Unleash est injoignable : jamais de fonctionnalité
  qui apparaît ou disparaît par surprise à cause d'un problème réseau (même
  philosophie de repli non bloquant que D13).
- **Ciblage par client** : chaque appel transmet `CLIENT_ID` (même variable
  que pour le registre central) comme propriété de contexte Unleash, pour
  activer un flag sur un sous-ensemble de clients pendant un rollout
  (stratégie "constraint" sur `clientId` dans l'interface Unleash).
- **Configuration** : `UNLEASH_URL` et `UNLEASH_API_TOKEN` (voir
  `.env.example`), déjà corrects par défaut en production
  (`docker-compose.prod.yml`, les conteneurs clients joignent `unleash` par
  son nom de service Docker sur le réseau partagé `midaserp_web`) ; à
  renseigner manuellement seulement en développement local pour tester un
  flag.
- **Première connexion** : l'interface d'administration Unleash est à
  `https://<UNLEASH_DOMAINE>` (voir `infra/.env.example`), réservée à
  l'éditeur. Changez le mot de passe administrateur par défaut dès la
  première connexion.
- **Distinction avec le "store" de modules existant** (`src/lib/modules-client.ts`)
  : les modules du store sont une offre commerciale payante par client
  (facturation, catalogue). Les feature flags Unleash sont un outil
  d'ingénierie pour l'éditeur (rollout progressif, A/B, retour en arrière
  immédiat sans redéploiement) ; les deux mécanismes ne se recouvrent pas et
  ne doivent pas être confondus.
