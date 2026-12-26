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
  // Plafond de tickets SAV inclus par mois, au-delà facturé en régie
  // (voir ticketsSavEnRegie dans src/lib/sav-quota.ts). NULL = palier
  // Custom, forfait négocié individuellement (abonnements.plafond_tickets_sav_negocie).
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

export const erreurs = pgTable("erreurs", {
  id: uuid("id").primaryKey().defaultRandom(),
  deploiementId: uuid("deploiement_id").references(() => deploiements.id),
  versionNumero: text("version_numero").notNull(),
  fonctionEnEchec: text("fonction_en_echec"),
  horodatage: timestamp("horodatage").notNull().defaultNow(),
});
