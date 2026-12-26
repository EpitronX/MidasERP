CREATE TYPE "public"."option_abonnement" AS ENUM('portfolio_vitrine');--> statement-breakpoint
CREATE TABLE "options_abonnement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"option" "option_abonnement" NOT NULL,
	"prix_mensuel" numeric NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"date_debut" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "options_abonnement_client_id_option_unique" UNIQUE("client_id","option")
);
--> statement-breakpoint
ALTER TABLE "options_abonnement" ADD CONSTRAINT "options_abonnement_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;