import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  numeric,
  boolean,
  pgEnum,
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

export const paliersTarifs = pgTable("paliers_tarifs", {
  id: uuid("id").primaryKey().defaultRandom(),
  palier: palierEnum("palier").notNull(),
  typeStructure: typeStructureEnum("type_structure").notNull(),
  prixMensuel: numeric("prix_mensuel"),
  prixAnnuel: numeric("prix_annuel"),
  // Garde-fous pour le compte Brevo mutualisé (gratuit, 300 e-mails/jour,
  // partagé entre tous les clients qui n'ont pas leur propre clé API) :
  // NULL = illimité (paliers avec compte Brevo dédié, ex. Custom).
  plafondEnvoisEmailParJour: integer("plafond_envois_email_par_jour"),
  plafondContactsEmail: integer("plafond_contacts_email"),
});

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
