import { pgTable, uuid, text, timestamp, jsonb, pgEnum } from "drizzle-orm/pg-core";
import { utilisateurs } from "./schema-metier";

// Journal d'audit immuable : une ligne par écriture critique (création,
// modification, suppression) sur une table métier. La table est en
// append-only : une migration dédiée interdit UPDATE/DELETE via un trigger
// Postgres, quel que soit le rôle applicatif utilisé.
export const auditActionEnum = pgEnum("audit_action", [
  "creation",
  "modification",
  "suppression",
]);

export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  horodatage: timestamp("horodatage").notNull().defaultNow(),
  utilisateurId: uuid("utilisateur_id").references(() => utilisateurs.id),
  utilisateurRole: text("utilisateur_role"),
  cleApiId: uuid("cle_api_id"),
  action: auditActionEnum("action").notNull(),
  table: text("table_metier").notNull(),
  entiteId: uuid("entite_id").notNull(),
  avant: jsonb("avant"),
  apres: jsonb("apres"),
  chemin: text("chemin"),
  adresseIp: text("adresse_ip"),
});
