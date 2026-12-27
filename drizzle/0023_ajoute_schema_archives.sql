CREATE SCHEMA "archives";
--> statement-breakpoint
CREATE TYPE "archives"."raison_archivage" AS ENUM('corbeille_expiree', 'ecriture_ancienne');--> statement-breakpoint
CREATE TABLE "archives"."lignes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entite" text NOT NULL,
	"identifiant_origine" uuid NOT NULL,
	"donnees" jsonb NOT NULL,
	"raison" "archives"."raison_archivage" NOT NULL,
	"archive_le" timestamp DEFAULT now() NOT NULL
);
