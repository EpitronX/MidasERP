CREATE TYPE "public"."diffusion_statut" AS ENUM('a_faire', 'fait');--> statement-breakpoint
CREATE TABLE "diffusion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evenement_id" uuid NOT NULL,
	"plateforme_id" uuid NOT NULL,
	"obligatoire" boolean DEFAULT true NOT NULL,
	"statut" "diffusion_statut" DEFAULT 'a_faire' NOT NULL,
	"url" text,
	"date_faite" date,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "diffusion_evenement_id_plateforme_id_unique" UNIQUE("evenement_id","plateforme_id")
);
--> statement-breakpoint
CREATE TABLE "diffusion_plateformes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"obligatoire" boolean DEFAULT true NOT NULL,
	"ordre" integer DEFAULT 0 NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "diffusion_plateformes_nom_unique" UNIQUE("nom")
);
--> statement-breakpoint
ALTER TABLE "evenements" ADD COLUMN "communication_lancee" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "evenements" ADD COLUMN "communication_forcee" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "diffusion" ADD CONSTRAINT "diffusion_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "diffusion" ADD CONSTRAINT "diffusion_plateforme_id_diffusion_plateformes_id_fk" FOREIGN KEY ("plateforme_id") REFERENCES "public"."diffusion_plateformes"("id") ON DELETE no action ON UPDATE no action;