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

export const roleEnum = pgEnum("role", [
  "administrateur",
  "gestionnaire",
  "mc",
  "artiste",
]);

export const utilisateurs = pgTable("utilisateurs", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  email: text("email").notNull().unique(),
  motDePasseHash: text("mot_de_passe_hash").notNull(),
  role: roleEnum("role").notNull(),
  actif: boolean("actif").notNull().default(true),
  // Renseigné uniquement pour role = "artiste" : relie le compte de
  // connexion à sa fiche Artistes, pour l'accès en libre-service à ses
  // propres dates et paiements (rien d'autre).
  artisteId: uuid("artiste_id").references(() => artistes.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const lieux = pgTable("lieux", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  adresse: text("adresse"),
  ville: text("ville"),
  capacite: integer("capacite"),
  contact: text("contact"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const artistes = pgTable("artistes", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  email: text("email"),
  telephone: text("telephone"),
  statutSocial: text("statut_social"),
  justificatifStatut: text("justificatif_statut"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const contacts = pgTable("contacts", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  email: text("email"),
  telephone: text("telephone"),
  accepteEmails: boolean("accepte_emails").notNull().default(true),
  dateConsentement: timestamp("date_consentement"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const evenements = pgTable("evenements", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  date: date("date").notNull(),
  lieuId: uuid("lieu_id").references(() => lieux.id),
  statut: text("statut").notNull().default("prevu"),
  archive: boolean("archive").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const evenementsArtistes = pgTable("evenements_artistes", {
  id: uuid("id").primaryKey().defaultRandom(),
  evenementId: uuid("evenement_id")
    .notNull()
    .references(() => evenements.id),
  artisteId: uuid("artiste_id")
    .notNull()
    .references(() => artistes.id),
});

export const billets = pgTable("billets", {
  id: uuid("id").primaryKey().defaultRandom(),
  evenementId: uuid("evenement_id")
    .notNull()
    .references(() => evenements.id),
  contactId: uuid("contact_id").references(() => contacts.id),
  prix: numeric("prix").notNull(),
  dateAchat: timestamp("date_achat").notNull().defaultNow(),
  source: text("source"),
});

export const paiements = pgTable("paiements", {
  id: uuid("id").primaryKey().defaultRandom(),
  evenementId: uuid("evenement_id").references(() => evenements.id),
  artisteId: uuid("artiste_id").references(() => artistes.id),
  role: text("role"),
  montantSaisi: numeric("montant_saisi"),
  montantCalcule: numeric("montant_calcule"),
  factureRecue: boolean("facture_recue").notNull().default(false),
  referenceFacture: text("reference_facture"),
  dateVersement: date("date_versement"),
});

export const mouvements = pgTable("mouvements", {
  id: uuid("id").primaryKey().defaultRandom(),
  date: date("date").notNull(),
  poste: text("poste").notNull(),
  sens: text("sens").notNull(),
  montant: numeric("montant").notNull(),
  justificatif: text("justificatif"),
  rapproche: boolean("rapproche").notNull().default(false),
});

export const echeances = pgTable("echeances", {
  id: uuid("id").primaryKey().defaultRandom(),
  libelle: text("libelle").notNull(),
  dateEcheance: date("date_echeance").notNull(),
  montant: numeric("montant"),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
});

export const financements = pgTable("financements", {
  id: uuid("id").primaryKey().defaultRandom(),
  organisme: text("organisme").notNull(),
  montantDemande: numeric("montant_demande"),
  montantObtenu: numeric("montant_obtenu"),
  statut: text("statut").notNull().default("demande"),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
});

export const adherents = pgTable("adherents", {
  id: uuid("id").primaryKey().defaultRandom(),
  contactId: uuid("contact_id").references(() => contacts.id),
  dateAdhesion: date("date_adhesion").notNull(),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
});

export const cotisations = pgTable("cotisations", {
  id: uuid("id").primaryKey().defaultRandom(),
  adherentId: uuid("adherent_id")
    .notNull()
    .references(() => adherents.id),
  annee: integer("annee").notNull(),
  montant: numeric("montant").notNull(),
  datePaiement: date("date_paiement"),
});

export const budget = pgTable("budget", {
  id: uuid("id").primaryKey().defaultRandom(),
  annee: integer("annee").notNull(),
  poste: text("poste").notNull(),
  sens: text("sens").notNull(),
  montantPrevu: numeric("montant_prevu").notNull(),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
});

export const materiel = pgTable("materiel", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  etat: text("etat"),
  localisation: text("localisation"),
  alerte: boolean("alerte").notNull().default(false),
  rangAlerte: integer("rang_alerte"),
});

export const echanges = pgTable("echanges", {
  id: uuid("id").primaryKey().defaultRandom(),
  contactId: uuid("contact_id").references(() => contacts.id),
  date: timestamp("date").notNull().defaultNow(),
  canal: text("canal"),
  resume: text("resume"),
});

export const consentements = pgTable("consentements", {
  id: uuid("id").primaryKey().defaultRandom(),
  contactId: uuid("contact_id")
    .notNull()
    .references(() => contacts.id),
  type: text("type").notNull(),
  accorde: boolean("accorde").notNull(),
  date: timestamp("date").notNull().defaultNow(),
});

// Pages publiques (vitrine) : annonces simples visibles sans connexion sur
// le sous-domaine du client, pour donner aux visiteurs extérieurs une
// raison de revenir. Contenu en texte enrichi minimal (pas de HTML brut,
// cf. src/lib/texte-riche.ts), jamais de HTML stocké tel quel.
export const pagesPubliques = pgTable("pages_publiques", {
  id: uuid("id").primaryKey().defaultRandom(),
  titre: text("titre").notNull(),
  date: date("date"),
  contenu: text("contenu").notNull(),
  // Une URL de photo par ligne ; nombre autorisé piloté par le palier
  // (PAGES_PUBLIQUES_MAX_PHOTOS), 1 incluse même au palier gratuit.
  photoUrls: text("photo_urls"),
  publie: boolean("publie").notNull().default(true),
  // Expiration (palier gratuit uniquement, cf. PAGES_PUBLIQUES_EXPIRATION_JOURS) :
  // une page expirée reste en base mais n'est plus visible sur la vitrine
  // tant qu'elle n'a pas été renouvelée. NULL = jamais d'expiration
  // (Essentiel/Pro/Custom, déjà payants).
  expireLe: date("expire_le"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Portfolio/vitrine (option payante, cf. VITRINE_PORTFOLIO_ACTIVE) : une
// seule ligne par client, informations générales affichées sur
// /vitrine/informations (adresse, contact, horaires...).
export const vitrineInformations = pgTable("vitrine_informations", {
  id: uuid("id").primaryKey().defaultRandom(),
  texte: text("texte").notNull().default(""),
  adresse: text("adresse"),
  email: text("email"),
  telephone: text("telephone"),
  horaires: text("horaires"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Traductions calculées automatiquement (fournisseur de traduction,
// cf. src/lib/traduction.ts), recalculées chaque nuit par
// src/scripts/traduire-vitrine.ts — jamais au moment de la requête d'un
// visiteur. Langues cibles : VITRINE_LANGUES_CIBLES (ex. "en,de").
// L'adresse, l'e-mail et le téléphone ne sont jamais traduits (données,
// pas du texte).
export const pagesPubliquesTraductions = pgTable(
  "pages_publiques_traductions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pagePubliqueId: uuid("page_publique_id")
      .notNull()
      .references(() => pagesPubliques.id, { onDelete: "cascade" }),
    langue: text("langue").notNull(),
    titre: text("titre").notNull(),
    contenu: text("contenu").notNull(),
    traduitLe: timestamp("traduit_le").notNull().defaultNow(),
  },
  (table) => [unique().on(table.pagePubliqueId, table.langue)],
);

export const vitrineInformationsTraductions = pgTable(
  "vitrine_informations_traductions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    vitrineInformationsId: uuid("vitrine_informations_id")
      .notNull()
      .references(() => vitrineInformations.id, { onDelete: "cascade" }),
    langue: text("langue").notNull(),
    texte: text("texte").notNull(),
    horaires: text("horaires"),
    traduitLe: timestamp("traduit_le").notNull().defaultNow(),
  },
  (table) => [unique().on(table.vitrineInformationsId, table.langue)],
);

// Questionnaires (éditeur façon Google Forms) : statut "brouillon" tant que
// la structure n'est pas figée, "publie" pour accepter des réponses,
// "ferme" pour conserver les réponses sans plus en accepter de nouvelles.
export const statutQuestionnaireEnum = pgEnum("statut_questionnaire", [
  "brouillon",
  "publie",
  "ferme",
]);

export const typeQuestionEnum = pgEnum("type_question", [
  "texte_court",
  "texte_long",
  "choix_unique",
  "choix_multiple",
  "echelle",
  "oui_non",
]);

export const questionnaires = pgTable("questionnaires", {
  id: uuid("id").primaryKey().defaultRandom(),
  titre: text("titre").notNull(),
  description: text("description"),
  statut: statutQuestionnaireEnum("statut").notNull().default("brouillon"),
  creeParId: uuid("cree_par_id").references(() => utilisateurs.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const questionnaireQuestions = pgTable("questionnaire_questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  questionnaireId: uuid("questionnaire_id")
    .notNull()
    .references(() => questionnaires.id, { onDelete: "cascade" }),
  ordre: integer("ordre").notNull().default(0),
  type: typeQuestionEnum("type").notNull(),
  libelle: text("libelle").notNull(),
  obligatoire: boolean("obligatoire").notNull().default(false),
  // Options de choix_unique/choix_multiple, stockées en JSON (ex.
  // '["Oui","Non"]') : pas de table séparée, une question n'a jamais plus
  // d'une poignée d'options.
  options: text("options"),
  echelleMin: integer("echelle_min"),
  echelleMax: integer("echelle_max"),
});

export const questionnaireReponses = pgTable("questionnaire_reponses", {
  id: uuid("id").primaryKey().defaultRandom(),
  questionnaireId: uuid("questionnaire_id")
    .notNull()
    .references(() => questionnaires.id, { onDelete: "cascade" }),
  // NULL si le répondant n'a pas de compte (ex. questionnaire partagé en
  // dehors de l'application) ; actuellement toujours renseigné, l'éditeur
  // n'exposant de lien de réponse qu'aux utilisateurs connectés.
  utilisateurId: uuid("utilisateur_id").references(() => utilisateurs.id),
  soumisLe: timestamp("soumis_le").notNull().defaultNow(),
});

export const questionnaireReponseValeurs = pgTable(
  "questionnaire_reponse_valeurs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reponseId: uuid("reponse_id")
      .notNull()
      .references(() => questionnaireReponses.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questionnaireQuestions.id, { onDelete: "cascade" }),
    // Texte libre, nombre (échelle) en texte, ou JSON d'un tableau de
    // libellés choisis (choix_multiple) : un seul champ texte, interprété
    // selon le type de la question associée.
    valeur: text("valeur"),
  },
);
