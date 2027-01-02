CREATE TYPE "public"."statut_livraison_webhook" AS ENUM('en_attente', 'succes', 'echec_definitif');--> statement-breakpoint
CREATE TABLE "webhooks_abonnements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"url" text NOT NULL,
	"evenements" text[] NOT NULL,
	"secret" text NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "webhooks_livraisons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"abonnement_id" uuid NOT NULL,
	"evenement" text NOT NULL,
	"charge" jsonb NOT NULL,
	"statut" "statut_livraison_webhook" DEFAULT 'en_attente' NOT NULL,
	"tentatives" integer DEFAULT 0 NOT NULL,
	"prochaine_tentative" timestamp DEFAULT now() NOT NULL,
	"dernier_code_reponse" integer,
	"derniere_erreur" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "webhooks_livraisons" ADD CONSTRAINT "webhooks_livraisons_abonnement_id_webhooks_abonnements_id_fk" FOREIGN KEY ("abonnement_id") REFERENCES "public"."webhooks_abonnements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "webhooks_livraisons_a_traiter_idx" ON "webhooks_livraisons" USING btree ("statut","prochaine_tentative");