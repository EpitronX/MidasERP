// Archivage hors base active, jamais supprimé (choix D2 / D3, chantier
// résilience production) : destination des lignes de la corbeille
// expirées après 30 jours (src/lib/corbeille.ts) et des écritures
// financières anciennes (paiements, mouvements) déplacées hors des tables
// actives pour préserver la vitesse des requêtes courantes. Un schéma
// Postgres séparé plutôt que des tables "_archives" par entité : plus
// simple à maintenir (une seule table générique), et séparé du schéma
// "public" pour qu'un accès en lecture seule puisse lui être accordé sans
// toucher aux droits sur les tables actives.
//
// Lecture réservée à un administrateur technique : aucune route API ni
// page de l'application n'expose ce schéma pour l'instant (voir
// src/scripts/archiver-donnees.ts, lancé par "npm run db:studio" ou une
// requête SQL directe pour consultation ponctuelle).
import { pgSchema, uuid, text, timestamp, jsonb } from "drizzle-orm/pg-core";

export const schemaArchives = pgSchema("archives");

export const raisonArchivageEnum = schemaArchives.enum("raison_archivage", [
  // Ligne de la corbeille dont les 30 jours de restauration sont écoulés.
  "corbeille_expiree",
  // Écriture financière active mais ancienne (voir seuil dans
  // archiver-donnees.ts), déplacée pour préserver la performance des
  // requêtes sur les tables actives.
  "ecriture_ancienne",
]);

export const lignesArchivees = schemaArchives.table("lignes", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Nom de la table d'origine (ex. "contacts", "paiements").
  entite: text("entite").notNull(),
  // id d'origine dans la table active, conservé pour toute recherche ou
  // restauration manuelle ultérieure par un administrateur technique.
  identifiantOrigine: uuid("identifiant_origine").notNull(),
  // Ligne complète telle qu'elle existait avant son archivage, en JSON :
  // évite de dupliquer le schéma de 13 tables différentes dans un schéma
  // d'archives qui n'a pas besoin d'être interrogé en SQL structuré.
  donnees: jsonb("donnees").notNull(),
  raison: raisonArchivageEnum("raison").notNull(),
  archiveLe: timestamp("archive_le").notNull().defaultNow(),
});
