CREATE TYPE "public"."auteur_message_ticket" AS ENUM('client', 'editeur');--> statement-breakpoint
CREATE TABLE "messages_ticket" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ticket_id" uuid NOT NULL,
	"auteur" "auteur_message_ticket" NOT NULL,
	"auteur_nom" text,
	"contenu" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "abonnements" ADD COLUMN "plafond_tickets_sav_negocie" integer;--> statement-breakpoint
ALTER TABLE "paliers_tarifs" ADD COLUMN "plafond_tickets_sav_par_mois" integer;--> statement-breakpoint
ALTER TABLE "messages_ticket" ADD CONSTRAINT "messages_ticket_ticket_id_tickets_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."tickets"("id") ON DELETE cascade ON UPDATE no action;