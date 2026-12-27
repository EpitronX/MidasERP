CREATE TYPE "public"."statut_export" AS ENUM('en_attente', 'en_cours', 'termine', 'echec');--> statement-breakpoint
CREATE TABLE "exports_globaux" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"demande_par_id" uuid NOT NULL,
	"statut" "statut_export" DEFAULT 'en_attente' NOT NULL,
	"chemin_archive" text,
	"taille_octets" integer,
	"jeton" text NOT NULL,
	"expire_le" timestamp,
	"erreur" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"termine_le" timestamp,
	CONSTRAINT "exports_globaux_jeton_unique" UNIQUE("jeton")
);
--> statement-breakpoint
ALTER TABLE "exports_globaux" ADD CONSTRAINT "exports_globaux_demande_par_id_utilisateurs_id_fk" FOREIGN KEY ("demande_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;