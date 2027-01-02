CREATE TYPE "public"."prospection_canal" AS ENUM('email', 'instagram', 'whatsapp');--> statement-breakpoint
CREATE TYPE "public"."prospection_statut_message" AS ENUM('envoye', 'repondu', 'relance_programmee', 'relance_bloquee', 'relance_envoyee_manuellement', 'annule');--> statement-breakpoint
CREATE TABLE "campagnes_prospection" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"canal" "prospection_canal" NOT NULL,
	"modele_message" text NOT NULL,
	"delai_relance_jours" integer DEFAULT 14 NOT NULL,
	"statut" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "connecteurs_prospection" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"canal" "prospection_canal" NOT NULL,
	"fournisseur" text,
	"compte_label" text,
	"secret_chiffre" text,
	"connecte" boolean DEFAULT false NOT NULL,
	"expire_le" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "connecteurs_prospection_canal_unique" UNIQUE("canal")
);
--> statement-breakpoint
CREATE TABLE "messages_prospection" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campagne_id" uuid NOT NULL,
	"contact_id" uuid,
	"destinataire_nom" text NOT NULL,
	"destinataire_identifiant" text NOT NULL,
	"statut" "prospection_statut_message" DEFAULT 'envoye' NOT NULL,
	"date_envoi" timestamp DEFAULT now() NOT NULL,
	"date_relance_prevue" timestamp,
	"date_reponse" timestamp,
	"note_pilotage" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "whatsapp_groupes" ADD COLUMN "notifie_relance_prospection_bloquee" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "messages_prospection" ADD CONSTRAINT "messages_prospection_campagne_id_campagnes_prospection_id_fk" FOREIGN KEY ("campagne_id") REFERENCES "public"."campagnes_prospection"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages_prospection" ADD CONSTRAINT "messages_prospection_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;