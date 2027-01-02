import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// Webhooks sortants (Phase 1, P1.11) : une URL cliente souscrit a une liste
// fermee d'evenements ("evenements.cree", "billets.cree"). Le secret sert a
// signer chaque livraison (HMAC-SHA256, en-tete X-Midas-Signature) pour que
// le client verifie l'authenticite de l'appel.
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

// File de reessai : chaque evenement declenche cree une ligne par abonnement
// concerne. Le traitement (script cron src/scripts/dispatcher-webhooks.ts ou
// POST /api/webhooks/dispatch) prend les lignes echues, avec un backoff
// exponentiel plafonne et un nombre de tentatives maximal.
export const webhooksLivraisons = pgTable(
  "webhooks_livraisons",
  {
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
  },
  (table) => [
    index("webhooks_livraisons_a_traiter_idx").on(table.statut, table.prochaineTentative),
  ],
);
