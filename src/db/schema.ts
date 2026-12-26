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

export const erreurs = pgTable("erreurs", {
  id: uuid("id").primaryKey().defaultRandom(),
  deploiementId: uuid("deploiement_id").references(() => deploiements.id),
  versionNumero: text("version_numero").notNull(),
  fonctionEnEchec: text("fonction_en_echec"),
  horodatage: timestamp("horodatage").notNull().defaultNow(),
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

// --- Forum de l'espace communautaire ---
// Deux usages pour un fil : "contribution" (discuter d'une fiche précise,
// un fil au plus par contribution) et "general" (discussion libre). Un
// modérateur peut masquer un message litigieux, jamais le supprimer :
// même logique que pour une contribution suspendue.
export const typeFilCommunauteEnum = pgEnum("type_fil_communaute", [
  "general",
  "contribution",
]);

export const forumFilsCommunaute = pgTable("forum_fils_communaute", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: typeFilCommunauteEnum("type").notNull(),
  // Rempli uniquement pour un fil de type "contribution" ; un seul fil par
  // contribution (contrainte unique, créé à la demande au premier accès).
  contributionId: uuid("contribution_id").references(
    () => contributionsCommunaute.id,
    { onDelete: "cascade" },
  ),
  contributeurId: uuid("contributeur_id")
    .notNull()
    .references(() => contributeursCommunaute.id),
  titre: text("titre").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  // Mis à jour à chaque nouveau message, pour trier les fils actifs en tête.
  dernierMessageLe: timestamp("dernier_message_le").notNull().defaultNow(),
}, (table) => ({
  contributionUnique: unique().on(table.contributionId),
}));

export const forumMessagesCommunaute = pgTable("forum_messages_communaute", {
  id: uuid("id").primaryKey().defaultRandom(),
  filId: uuid("fil_id")
    .notNull()
    .references(() => forumFilsCommunaute.id, { onDelete: "cascade" }),
  contributeurId: uuid("contributeur_id")
    .notNull()
    .references(() => contributeursCommunaute.id),
  contenu: text("contenu").notNull(),
  // Jamais de suppression : un message masqué reste en base, son contenu
  // n'est simplement plus affiché au public.
  masque: boolean("masque").notNull().default(false),
  masqueMotif: text("masque_motif"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const forumMessagesCommunauteSignalements = pgTable(
  "forum_messages_communaute_signalements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    messageId: uuid("message_id")
      .notNull()
      .references(() => forumMessagesCommunaute.id, { onDelete: "cascade" }),
    signaleParEmail: text("signale_par_email"),
    motif: text("motif").notNull(),
    description: text("description"),
    statut: statutSignalementCommunauteEnum("statut")
      .notNull()
      .default("ouvert"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
);
