CREATE TYPE "public"."type_erreur" AS ENUM('serveur', 'client');--> statement-breakpoint
ALTER TYPE "public"."role" ADD VALUE 'editeur';--> statement-breakpoint
CREATE TABLE "erreurs_application" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "type_erreur" NOT NULL,
	"message" text NOT NULL,
	"pile" text,
	"route" text,
	"methode" text,
	"utilisateur_id" uuid,
	"horodatage" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "erreurs_application" ADD CONSTRAINT "erreurs_application_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;