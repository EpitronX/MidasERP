CREATE TYPE "public"."statut_demande_amelioration" AS ENUM('nouvelle', 'en_cours', 'traitee', 'refusee');--> statement-breakpoint
CREATE TABLE "cles_api" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"nom" text NOT NULL,
	"scopes" text[] DEFAULT '{}' NOT NULL,
	"secret_hash" text NOT NULL,
	"derniere_utilisation" timestamp,
	"revoquee_le" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "demandes_amelioration" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titre" text NOT NULL,
	"description" text,
	"origine" text NOT NULL,
	"statut" "statut_demande_amelioration" DEFAULT 'nouvelle' NOT NULL,
	"utilisateur_id" uuid,
	"horodatage" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cles_api" ADD CONSTRAINT "cles_api_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demandes_amelioration" ADD CONSTRAINT "demandes_amelioration_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;