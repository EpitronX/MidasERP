import {
  pgTable,
  uuid,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  pgEnum,
} from "drizzle-orm/pg-core";

// Abonnements : une URL cliente souscrit à une liste d'événements
// (ex: "evenements.cree", "billets.cree"). Le secret sert à signer chaque
// livraison (HMAC SHA-256, en-tête X-Midas-Signature) pour que le client
// vérifie l'authenticité de l'appel.
export const webhooksAbonnements = pgTable("webhooks_abonnements", {
  id: uuid("id").primaryKey().defaultRandom(),
  url: text("url").notNull(),
  evenements: text("evenements").array().notNull(),
  secret: text("secret").notNull(),
  actif: boolean("actif").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const statutLivraisonEnum = pgEnum("statut_livraison_webhook", [
  "en_attente",
  "succes",
  "echec_definitif",
]);

// File d'attente de réessai : chaque événement déclenché crée une ligne par
// abonnement concerné. /api/webhooks/dispatch (appelé par un cron externe)
// traite les lignes dont prochaineTentative est passée, avec un backoff
// exponentiel plafonné et un nombre de tentatives maximal.
export const webhooksLivraisons = pgTable("webhooks_livraisons", {
  id: uuid("id").primaryKey().defaultRandom(),
  abonnementId: uuid("abonnement_id")
    .notNull()
    .references(() => webhooksAbonnements.id),
  evenement: text("evenement").notNull(),
  charge: jsonb("charge").notNull(),
  statut: statutLivraisonEnum("statut").notNull().default("en_attente"),
  tentatives: integer("tentatives").notNull().default(0),
  prochaineTentative: timestamp("prochaine_tentative").notNull().defaultNow(),
  dernierCodeReponse: integer("dernier_code_reponse"),
  derniereErreur: text("derniere_erreur"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
