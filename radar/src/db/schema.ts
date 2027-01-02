import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  numeric,
  boolean,
  date,
  time,
  pgEnum,
} from "drizzle-orm/pg-core";

// Base dédiée au Radar des plateaux, séparée de chaque base cliente MIDAS.
// Aucune donnée financière ni personnelle de MIDAS n'est stockée ici.
// Retrait logique uniquement (colonne "retire"), jamais de suppression.

export const statutEvenementEnum = pgEnum("statut_evenement", [
  "confirme",
  "provisoire",
  "detecte_a_confirmer",
]);

export const typeRemunerationEnum = pgEnum("type_remuneration", [
  "cachet",
  "chapeau",
  "benevole",
  "non_precise",
]);

export const niveauRechercheEnum = pgEnum("niveau_recherche", [
  "debutants",
  "confirmes",
  "tous",
]);

export const statutAffiliationEnum = pgEnum("statut_affiliation", [
  "demandee",
  "validee",
  "refusee",
]);

export const decisionDoublonEnum = pgEnum("decision_doublon", [
  "en_attente",
  "fusionner",
  "distinguer",
]);

// Structures : comedy clubs, collectifs, associations, lieux programmateurs.
export const structures = pgTable("structures", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  ville: text("ville"),
  zone: text("zone"), // ex. "Alsace", "Lorraine", "Moselle sud"
  contactPublic: text("contact_public"),
  siteWeb: text("site_web"),
  reseauxSociaux: text("reseaux_sociaux"),
  retire: boolean("retire").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Lieux : salles où se déroulent les événements. Table propre au Radar
// (le Radar n'a pas accès à la table Lieux de chaque client MIDAS, qui vit
// dans une base isolée), avec géocodage et alias de noms pour la
// déduplication.
export const lieux = pgTable("lieux", {
  id: uuid("id").primaryKey().defaultRandom(),
  nom: text("nom").notNull(),
  nomNormalise: text("nom_normalise").notNull(),
  ville: text("ville"),
  adresse: text("adresse"),
  latitude: numeric("latitude", { precision: 9, scale: 6 }),
  longitude: numeric("longitude", { precision: 9, scale: 6 }),
  geocodeLe: timestamp("geocode_le"),
  retire: boolean("retire").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Alias de noms de lieux (ex. "Cab'Anne" / "La Cab'Anne"), pour la
// déduplication par lieu canonique.
export const lieuxAlias = pgTable("lieux_alias", {
  id: uuid("id").primaryKey().defaultRandom(),
  lieuId: uuid("lieu_id")
    .notNull()
    .references(() => lieux.id),
  alias: text("alias").notNull(),
  aliasNormalise: text("alias_normalise").notNull(),
});

// Résidences : une structure qui programme régulièrement un lieu. Sert à
// l'alerte "déjà pris".
export const residences = pgTable("residences", {
  id: uuid("id").primaryKey().defaultRandom(),
  lieuId: uuid("lieu_id")
    .notNull()
    .references(() => lieux.id),
  structureId: uuid("structure_id")
    .notNull()
    .references(() => structures.id),
  jourRecurrent: integer("jour_recurrent"), // 0 = dimanche ... 6 = samedi, optionnel
  debut: date("debut").notNull(),
  fin: date("fin"),
  statut: text("statut").notNull().default("actif"), // actif | termine
  retire: boolean("retire").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Événement réseau canonique. Un événement peut avoir plusieurs sources
// (voir sourcesEvenement), fusionnées de façon non destructive.
export const evenements = pgTable("evenements", {
  id: uuid("id").primaryKey().defaultRandom(),
  structureId: uuid("structure_id").references(() => structures.id),
  lieuId: uuid("lieu_id").references(() => lieux.id),
  date: date("date").notNull(),
  heure: time("heure"),
  titre: text("titre").notNull(),
  titreNormalise: text("titre_normalise").notNull(),
  discipline: text("discipline").notNull().default("stand-up"),
  statut: statutEvenementEnum("statut").notNull().default("provisoire"),
  placesHumoristes: integer("places_humoristes"),
  typeRemuneration: typeRemunerationEnum("type_remuneration").default(
    "non_precise",
  ),
  niveauRecherche: niveauRechercheEnum("niveau_recherche"),
  lienBilletterie: text("lien_billetterie"),
  // Champ saisi par une structure : l'emporte toujours sur une valeur
  // collectée automatiquement (voir src/lib/fusion.ts).
  saisieManuelle: boolean("saisie_manuelle").notNull().default(true),
  retire: boolean("retire").notNull().default(false),
  retireConfirmations: integer("retire_confirmations").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Sources d'un événement canonique (connecteur, identifiant, URL, dernière
// vue). Aucune fusion destructive : chaque source reste tracée.
export const sourcesEvenement = pgTable("sources_evenement", {
  id: uuid("id").primaryKey().defaultRandom(),
  evenementId: uuid("evenement_id")
    .notNull()
    .references(() => evenements.id),
  connecteur: text("connecteur").notNull(), // "manuel" | "ics" | "helloasso" | ...
  identifiantSource: text("identifiant_source"),
  url: text("url"),
  derniereVueLe: timestamp("derniere_vue_le").notNull().defaultNow(),
});

// Connecteurs configurés par structure. Les clés d'API ne sont jamais
// stockées ici : uniquement la référence de variable d'environnement.
export const connecteurs = pgTable("connecteurs", {
  id: uuid("id").primaryKey().defaultRandom(),
  structureId: uuid("structure_id")
    .notNull()
    .references(() => structures.id),
  type: text("type").notNull(), // "ics" pour l'incrément A
  url: text("url"),
  actif: boolean("actif").notNull().default(true),
  autorisationVerifiee: boolean("autorisation_verifiee")
    .notNull()
    .default(false),
  derniereCollecteLe: timestamp("derniere_collecte_le"),
  derniereErreur: text("derniere_erreur"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Paires candidates de doublons, pour la file de confirmation en un clic.
export const doublons = pgTable("doublons", {
  id: uuid("id").primaryKey().defaultRandom(),
  evenementAId: uuid("evenement_a_id")
    .notNull()
    .references(() => evenements.id),
  evenementBId: uuid("evenement_b_id")
    .notNull()
    .references(() => evenements.id),
  score: numeric("score", { precision: 4, scale: 3 }).notNull(),
  decision: decisionDoublonEnum("decision").notNull().default("en_attente"),
  decideLe: timestamp("decide_le"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Abonnements d'alertes par e-mail, sans compte (consentement horodaté,
// désinscription en un clic).
export const abonnementsAlertes = pgTable("abonnements_alertes", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  zone: text("zone"),
  typeAlerte: text("type_alerte").notNull().default("digest_hebdomadaire"),
  consentementLe: timestamp("consentement_le").notNull().defaultNow(),
  jetonDesinscription: uuid("jeton_desinscription").notNull().defaultRandom(),
  actif: boolean("actif").notNull().default(true),
});

// Demandes d'affiliation (incrément B, table créée dès maintenant pour ne
// pas migrer deux fois le schéma).
export const affiliations = pgTable("affiliations", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  structureId: uuid("structure_id").references(() => structures.id),
  lieuId: uuid("lieu_id").references(() => lieux.id),
  role: text("role").notNull().default("contributeur"),
  statut: statutAffiliationEnum("statut").notNull().default("demandee"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Journal : qui a vu, proposé, fusionné, validé. Pas de données
// personnelles au delà de l'e-mail de l'auteur de l'action.
export const journal = pgTable("journal", {
  id: uuid("id").primaryKey().defaultRandom(),
  action: text("action").notNull(),
  cible: text("cible"), // ex. "evenement:<id>"
  auteurEmail: text("auteur_email"),
  details: text("details"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
