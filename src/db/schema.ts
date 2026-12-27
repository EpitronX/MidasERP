import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  numeric,
  boolean,
  date,
  pgEnum,
  unique,
} from "drizzle-orm/pg-core";

export const typeStructureEnum = pgEnum("type_structure", [
  "association",
  "pme",
  "tiers_lieu",
]);

export const palierEnum = pgEnum("palier", [
  "decouverte",
  "essentiel",
  "pro",
  "custom",
]);

export const cycleFacturationEnum = pgEnum("cycle_facturation", [
  "mensuel",
  "annuel",
]);

export const statutAbonnementEnum = pgEnum("statut_abonnement", [
  "essai",
  "actif",
  "expire",
  "annule",
]);

export const statutTicketEnum = pgEnum("statut_ticket", [
  "ouvert",
  "en_cours",
  "resolu",
  "ferme",
]);

export const prioriteTicketEnum = pgEnum("priorite_ticket", [
  "basse",
  "normale",
  "haute",
  "bloquante",
]);

export const auteurMessageTicketEnum = pgEnum("auteur_message_ticket", [
  "client",
  "editeur",
]);

export const clients = pgTable("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  typeStructure: typeStructureEnum("type_structure").notNull(),
  chiffreAffairesAnnuel: numeric("chiffre_affaires_annuel"),
  email: text("email").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Un compte Brevo mutualisé par groupe de paliers (ex. un compte gratuit
// pour Essentiel, un compte payant séparé pour Pro), pour que la
// réputation d'envoi d'un palier ne dégrade pas la délivrabilité d'un
// autre. Le palier Custom n'en référence aucun (BYOK ou clé dédiée,
// provisionnée hors de ce mécanisme).
export const comptesBrevo = pgTable("comptes_brevo", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  plafondEnvoisParJour: integer("plafond_envois_par_jour").notNull(),
});

export const paliersTarifs = pgTable("paliers_tarifs", {
  id: uuid("id").primaryKey().defaultRandom(),
  palier: palierEnum("palier").notNull(),
  typeStructure: typeStructureEnum("type_structure").notNull(),
  prixMensuel: numeric("prix_mensuel"),
  prixAnnuel: numeric("prix_annuel"),
  // Quel compte Brevo mutualisé ce palier utilise (NULL = aucun : Custom,
  // BYOK ou clé dédiée hors de ce mécanisme).
  compteBrevoId: uuid("compte_brevo_id").references(() => comptesBrevo.id),
  // Plafond propre à CE client sur le compte mutualisé ci-dessus. NULL tant
  // que le chiffre n'a pas été décidé : traité comme "non configuré", donc
  // refusé par défaut plutôt qu'illimité (voir src/lib/brevo-quota.ts).
  plafondEnvoisEmailParJour: integer("plafond_envois_email_par_jour"),
  plafondContactsEmail: integer("plafond_contacts_email"),
  // Plafond de tickets SAV inclus par mois, au-delà facturé en régie (voir
  // ticketsSavEnRegie dans src/lib/sav-quota.ts). NULL = palier Custom,
  // forfait négocié individuellement (abonnements.plafond_tickets_sav_negocie).
  plafondTicketsSavParMois: integer("plafond_tickets_sav_par_mois"),
});

// Usage quotidien d'un compte Brevo mutualisé, tous clients confondus :
// le plafond réel de Brevo (ex. 300/jour sur le compte gratuit) s'applique
// ici, en plus du plafond par client ci-dessus.
export const brevoUsageCompte = pgTable(
  "brevo_usage_compte",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    compteBrevoId: uuid("compte_brevo_id")
      .notNull()
      .references(() => comptesBrevo.id),
    jour: date("jour").notNull(),
    nombreEnvoye: integer("nombre_envoye").notNull().default(0),
  },
  (table) => [unique().on(table.compteBrevoId, table.jour)],
);

// Usage quotidien d'un client donné, quel que soit le compte Brevo utilisé.
export const brevoUsageClient = pgTable(
  "brevo_usage_client",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id),
    jour: date("jour").notNull(),
    nombreEnvoye: integer("nombre_envoye").notNull().default(0),
  },
  (table) => [unique().on(table.clientId, table.jour)],
);

export const abonnements = pgTable("abonnements", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id),
  palier: palierEnum("palier").notNull(),
  cycleFacturation: cycleFacturationEnum("cycle_facturation"),
  statut: statutAbonnementEnum("statut").notNull().default("essai"),
  dateDebut: timestamp("date_debut").notNull().defaultNow(),
  dateFin: timestamp("date_fin"),
  miseAJourAutomatique: boolean("mise_a_jour_automatique")
    .notNull()
    .default(false),
  // Forfait SAV négocié individuellement (palier Custom uniquement) :
  // prioritaire sur paliersTarifs.plafond_tickets_sav_par_mois quand
  // renseigné. NULL = pas (encore) négocié.
  plafondTicketsSavNegocie: integer("plafond_tickets_sav_negocie"),
});

export const optionAbonnementEnum = pgEnum("option_abonnement", [
  "portfolio_vitrine",
]);

// Options payantes au-dessus du palier (ex. portfolio vitrine, décidé à
// 10 €/mois). Une ligne par client ayant souscrit l'option ; l'activation
// technique reste un réglage du conteneur du client (ex.
// VITRINE_PORTFOLIO_ACTIVE), cette table ne sert qu'au suivi de
// facturation côté éditeur.
export const optionsAbonnement = pgTable(
  "options_abonnement",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id),
    option: optionAbonnementEnum("option").notNull(),
    prixMensuel: numeric("prix_mensuel").notNull(),
    actif: boolean("actif").notNull().default(true),
    dateDebut: timestamp("date_debut").notNull().defaultNow(),
  },
  (table) => [unique().on(table.clientId, table.option)],
);

export const versions = pgTable("versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  numero: text("numero").notNull(),
  schema: integer("schema").notNull(),
  datePublication: timestamp("date_publication").notNull().defaultNow(),
  notes: text("notes"),
});

export const deploiements = pgTable("deploiements", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id),
  versionId: uuid("version_id")
    .notNull()
    .references(() => versions.id),
  // Sous-domaine réservé (ex. "nomduclient" pour nomduclient.midaserp.com),
  // qui identifie le conteneur dédié de ce client pour le reverse-proxy
  // (un conteneur + une base par client, y compris au palier gratuit).
  sousDomaine: text("sous_domaine").notNull().unique(),
  derniereVerification: timestamp("derniere_verification"),
});

export const tickets = pgTable("tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id),
  sujet: text("sujet").notNull(),
  description: text("description"),
  statut: statutTicketEnum("statut").notNull().default("ouvert"),
  priorite: prioriteTicketEnum("priorite").notNull().default("normale"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Conversation d'un ticket SAV : le premier message reprend la
// description à la création (voir POST /api/sav/tickets), puis chaque
// échange (client ou éditeur MIDAS) s'ajoute ici. auteur_nom est une
// simple étiquette d'affichage (ex. nom de l'utilisateur côté conteneur
// client) : le registre central n'a pas accès à la table utilisateurs
// propre à chaque conteneur client, donc pas de clé étrangère possible.
export const messagesTicket = pgTable("messages_ticket", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: uuid("ticket_id")
    .notNull()
    .references(() => tickets.id, { onDelete: "cascade" }),
  auteur: auteurMessageTicketEnum("auteur").notNull(),
  auteurNom: text("auteur_nom"),
  contenu: text("contenu").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// API publique : une clé par intégration tierce d'un client, jamais
// partagée entre clients (clientId obligatoire). Le secret n'est jamais
// stocké en clair (secretHash, même hachage que les mots de passe
// utilisateurs, voir src/lib/auth.ts), affiché une seule fois à la
// création (voir POST /api/cles-api). scopes est une liste fermée
// (src/lib/api-publique-scopes.ts), table:droit (ex. "evenements:lecture"),
// vérifiée à la création et à chaque appel (src/lib/autorisation.ts).
// Une clé révoquée (revoqueeLe renseigné) ne peut plus obtenir de nouveau
// jeton (POST /api/cles-api/jeton) ; les jetons déjà émis restent valides
// jusqu'à leur expiration (1h, voir src/lib/jeton-api-publique.ts).
export const clesApi = pgTable("cles_api", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id),
  nom: text("nom").notNull(),
  scopes: text("scopes").array().notNull().default([]),
  secretHash: text("secret_hash").notNull(),
  derniereUtilisation: timestamp("derniere_utilisation"),
  revoqueeLe: timestamp("revoquee_le"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const erreurs = pgTable("erreurs", {
  id: uuid("id").primaryKey().defaultRandom(),
  deploiementId: uuid("deploiement_id").references(() => deploiements.id),
  versionNumero: text("version_numero").notNull(),
  fonctionEnEchec: text("fonction_en_echec"),
  horodatage: timestamp("horodatage").notNull().defaultNow(),
});

// Health Score hebdomadaire par client (choix structurant confirmé :
// calculé côté registre éditeur, pas par organisation interne au
// conteneur du client, le modèle actuel n'ayant pas de multi-tenance
// logique, voir README "Déploiement"). Chaque conteneur client remonte
// son activité une fois par semaine (src/scripts/signaler-activite.ts,
// cron du lundi) au même titre que /api/erreurs ou /api/licence/verifier
// (D13 : non bloquant, absence de remontée tolérée). Le score lui-même
// est calculé ici, à la réception (pas côté client), pour rester
// comparable d'un client à l'autre même si la formule évolue.
export const activiteHebdomadaire = pgTable(
  "activite_hebdomadaire",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id),
    deploiementId: uuid("deploiement_id").references(() => deploiements.id),
    // Lundi de la semaine couverte (date, pas timestamp : une ligne par
    // semaine calendaire).
    semaine: date("semaine").notNull(),
    // Nombre d'enregistrements créés cette semaine, tous types confondus
    // (voir la liste des tables suivies dans signaler-activite.ts) : proxy
    // d'usage réel, en l'absence d'un suivi de connexion existant.
    nbEnregistrementsCrees: integer("nb_enregistrements_crees").notNull(),
    // 0-100, calculé à la réception à partir de l'historique de ce client
    // (comparaison à la moyenne des 4 semaines précédentes) : voir
    // calculerScoreSante dans src/lib/sante.ts. 100 par défaut tant qu'il
    // n'y a pas assez d'historique pour détecter une baisse.
    score: integer("score").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [unique().on(table.clientId, table.semaine)],
);

// --- Store de modules (store.midaserp) ---------------------------------
//
// Catalogue, panier/paiement et modération des modules proposés par
// l'éditeur ou par la communauté. Le code exécutable d'un module et la
// façon dont il tournerait chez un client (sandboxing, permissions) sont
// hors scope ici tant que le cadrage sécurité n'est pas validé :
// modulesVersions.cheminPackage n'est qu'une référence déposée en vue
// d'une revue manuelle, jamais installée ni exécutée automatiquement.
// --- Store de modules (store.midaserp) ---------------------------------
//
// Catalogue, panier/paiement et modération des modules proposés par
// l'éditeur ou par la communauté. Le code exécutable d'un module et la
// façon dont il tournerait chez un client (sandboxing, permissions) sont
// hors scope ici tant que le cadrage sécurité n'est pas validé :
// modulesVersions.cheminPackage n'est qu'une référence déposée en vue
// d'une revue manuelle, jamais installée ni exécutée automatiquement.

export const statutModuleEnum = pgEnum("statut_module", [
  "brouillon",
  "soumis",
  "en_revue",
  "approuve",
  "rejete",
  "suspendu",
]);

export const statutSignalementEnum = pgEnum("statut_signalement", [
  "ouvert",
  "en_cours",
  "resolu",
  "rejete",
]);

export const statutCommandeModuleEnum = pgEnum("statut_commande_module", [
  "en_attente",
  "payee",
  "echouee",
  "remboursee",
]);

// Auteur communautaire d'un module proposé au store : distinct de
// "clients", un auteur n'est pas forcément abonné à MIDAS ERP. NULL sur
// modules.auteurId = module officiel, publié par l'éditeur lui-même.
export const auteursModules = pgTable("auteurs_modules", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const modules = pgTable("modules", {
  id: uuid("id").primaryKey().defaultRandom(),
  auteurId: uuid("auteur_id").references(() => auteursModules.id),
  nom: text("nom").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull(),
  categorie: text("categorie"),
  prixMensuelCentimes: integer("prix_mensuel_centimes"), // NULL = gratuit
  statut: statutModuleEnum("statut").notNull().default("brouillon"),
  versionGuidelineAcceptee: text("version_guideline_acceptee"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  soumisLe: timestamp("soumis_le"),
  valideLe: timestamp("valide_le"),
});

export const modulesVersions = pgTable(
  "modules_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => modules.id),
    numero: text("numero").notNull(), // ex. "1.0.0"
    notes: text("notes"),
    // Référence au paquet déposé (dépôt Git, archive) : revue manuelle
    // uniquement, aucune exécution automatique.
    cheminPackage: text("chemin_package"),
    // Capacités demandées par l'auteur, prises dans la liste fermée et
    // prédéfinie src/lib/modules-capacites.ts (D3) : jamais une capacité
    // libre. L'administrateur n'approuve, à la revue, qu'un sous-ensemble
    // (capacitesApprouvees) : le module n'obtient jamais plus que demandé
    // ni plus qu'approuvé.
    capacitesDemandees: text("capacites_demandees").array().notNull().default([]),
    capacitesApprouvees: text("capacites_approuvees").array().notNull().default([]),
    // Binaire WASM compilé, déposé par l'administrateur après revue (pas
    // par l'auteur : jamais d'installation automatique depuis
    // cheminPackage). hacheSha256 détecte un remplacement silencieux
    // après approbation.
    wasmChemin: text("wasm_chemin"),
    wasmHacheSha256: text("wasm_hache_sha256"),
    statut: statutModuleEnum("statut").notNull().default("en_revue"),
    soumisLe: timestamp("soumis_le").notNull().defaultNow(),
    revuPar: uuid("revu_par"),
    revuLe: timestamp("revu_le"),
    commentaireRevue: text("commentaire_revue"),
  },
  (table) => [unique().on(table.moduleId, table.numero)],
);

export const modulesSignalements = pgTable("modules_signalements", {
  id: uuid("id").primaryKey().defaultRandom(),
  moduleId: uuid("module_id")
    .notNull()
    .references(() => modules.id),
  emailSignalant: text("email_signalant"),
  motif: text("motif").notNull(),
  description: text("description"),
  statut: statutSignalementEnum("statut").notNull().default("ouvert"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  traitePar: uuid("traite_par"),
  traiteLe: timestamp("traite_le"),
});

export const commandesModules = pgTable("commandes_modules", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id),
  statut: statutCommandeModuleEnum("statut").notNull().default("en_attente"),
  montantTotalCentimes: integer("montant_total_centimes").notNull(),
  devise: text("devise").notNull().default("eur"),
  stripeSessionId: text("stripe_session_id"),
  // D5 : abonnement Stripe récurrent (mode "subscription"), pas un paiement
  // unique renouvelé manuellement. Un identifiant par commande : un ajout
  // ultérieur de modules crée un nouvel abonnement Stripe plutôt que de
  // modifier celui-ci, par simplicité pour cette première version.
  stripeSubscriptionId: text("stripe_subscription_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  payeeLe: timestamp("payee_le"),
});

export const lignesCommandeModules = pgTable("lignes_commande_modules", {
  id: uuid("id").primaryKey().defaultRandom(),
  commandeId: uuid("commande_id")
    .notNull()
    .references(() => commandesModules.id),
  moduleId: uuid("module_id")
    .notNull()
    .references(() => modules.id),
  prixUnitaireCentimes: integer("prix_unitaire_centimes").notNull(),
});

// Abonnement actif d'un client à un module payant, créé/maintenu à la
// confirmation du paiement. Prix figé à la souscription (snapshot) : un
// changement de tarif du module n'affecte pas les abonnements en cours.
export const abonnementsModules = pgTable(
  "abonnements_modules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => modules.id),
    prixMensuelCentimes: integer("prix_mensuel_centimes").notNull(),
    // Abonnement Stripe récurrent correspondant (D5) ; actif/dateFin
    // reflètent son statut, mis à jour par les webhooks
    // customer.subscription.updated/deleted.
    stripeSubscriptionId: text("stripe_subscription_id"),
    actif: boolean("actif").notNull().default(true),
    dateDebut: timestamp("date_debut").notNull().defaultNow(),
    dateFin: timestamp("date_fin"),
  },
  (table) => [unique().on(table.clientId, table.moduleId)],
);

// Répartition des revenus avec l'auteur d'un module payant (part par
// défaut 70 % reversés à l'auteur, confirmée en D4). Une ligne par
// facture Stripe encaissée (création de l'abonnement, puis chaque
// échéance récurrente via invoice.paid), pas par abonnement, pour un
// suivi précis même sur un abonnement de longue durée.
export const revenusAuteursModules = pgTable("revenus_auteurs_modules", {
  id: uuid("id").primaryKey().defaultRandom(),
  moduleId: uuid("module_id")
    .notNull()
    .references(() => modules.id),
  commandeId: uuid("commande_id").references(() => commandesModules.id),
  montantBrutCentimes: integer("montant_brut_centimes").notNull(),
  partAuteurPourcent: integer("part_auteur_pourcent").notNull().default(70),
  montantAuteurCentimes: integer("montant_auteur_centimes").notNull(),
  verse: boolean("verse").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  verseLe: timestamp("verse_le"),
});

// Charte de publication (guideline) soumise à tout auteur avant
// soumission d'un module. Une seule ligne vivante (version courante) ;
// modules.versionGuidelineAcceptee fige la version acceptée au moment de
// la soumission.
export const guidelineModules = pgTable("guideline_modules", {
  id: uuid("id").primaryKey().defaultRandom(),
  version: text("version").notNull(),
  contenu: text("contenu").notNull(),
  misAJourLe: timestamp("mis_a_jour_le").notNull().defaultNow(),
});

// --- Espace communautaire (blog.midaserp) ---
// Transverse à tous les clients, donc rattaché au registre central et non
// au schéma métier déployé par client. Un compte "contributeur" est
// indépendant des comptes applicatifs d'un client (table `utilisateurs` de
// schema-metier.ts) : la communauté n'est pas un conteneur client, elle n'a
// donc pas accès à ce système d'authentification par conteneur.
export const roleCommunauteEnum = pgEnum("role_communaute", [
  "contributeur",
  "moderateur",
]);

export const typeContenuCommunauteEnum = pgEnum("type_contenu_communaute", [
  "module",
  "questionnaire",
]);

// "soumis" : en attente de modération, invisible du public.
// "publie" : visible et partageable.
// "rejete" : refusé par un modérateur (motifDecision renseigné).
// "suspendu" : retiré après publication (signalement ou modération),
// jamais supprimé.
export const statutContributionCommunauteEnum = pgEnum(
  "statut_contribution_communaute",
  ["soumis", "publie", "rejete", "suspendu"],
);

export const statutSignalementCommunauteEnum = pgEnum(
  "statut_signalement_communaute",
  ["ouvert", "traite", "rejete"],
);

export const contributeursCommunaute = pgTable("contributeurs_communaute", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  motDePasseHash: text("mot_de_passe_hash").notNull(),
  nomAffiche: text("nom_affiche").notNull(),
  role: roleCommunauteEnum("role").notNull().default("contributeur"),
  // Lien optionnel vers un client payant de la plateforme, pour afficher
  // "développé par un client MIDAS" ; NULL = contributeur externe.
  clientId: uuid("client_id").references(() => clients.id),
  actif: boolean("actif").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Fiche de présentation uniquement : ce module ne stocke, n'exécute et
// n'installe jamais le contenu réel (code d'un module, export d'un
// questionnaire). `urlRessource` pointe vers le dépôt ou le fichier externe.
// L'activation chez un client tiers est un sujet distinct (store.midaserp) :
// un partage publié ici ne devient jamais actif automatiquement ailleurs.
export const contributionsCommunaute = pgTable("contributions_communaute", {
  id: uuid("id").primaryKey().defaultRandom(),
  contributeurId: uuid("contributeur_id")
    .notNull()
    .references(() => contributeursCommunaute.id),
  type: typeContenuCommunauteEnum("type").notNull(),
  titre: text("titre").notNull(),
  description: text("description").notNull(),
  urlRessource: text("url_ressource"),
  version: text("version"),
  statut: statutContributionCommunauteEnum("statut")
    .notNull()
    .default("soumis"),
  motifDecision: text("motif_decision"),
  vues: integer("vues").notNull().default(0),
  publieLe: timestamp("publie_le"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const contributionsCommunauteSignalements = pgTable(
  "contributions_communaute_signalements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    contributionId: uuid("contribution_id")
      .notNull()
      .references(() => contributionsCommunaute.id, { onDelete: "cascade" }),
    // Pas de compte requis pour signaler : email facultatif, pour un
    // éventuel retour, jamais pour authentifier le signalement.
    signaleParEmail: text("signale_par_email"),
    motif: text("motif").notNull(),
    description: text("description"),
    statut: statutSignalementCommunauteEnum("statut")
      .notNull()
      .default("ouvert"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
);
