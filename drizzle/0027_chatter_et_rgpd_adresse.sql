CREATE TYPE "public"."chatter_entite" AS ENUM('contact', 'adherent', 'artiste', 'evenement', 'paiement');--> statement-breakpoint
CREATE TABLE "chatter_mentions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"utilisateur_id" uuid NOT NULL,
	"lu_le" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chatter_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entite_type" "chatter_entite" NOT NULL,
	"entite_id" uuid NOT NULL,
	"auteur_id" uuid NOT NULL,
	"corps" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chatter_pieces_jointes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"nom_original" text NOT NULL,
	"chemin_fichier" text NOT NULL,
	"type_mime" text NOT NULL,
	"taille_octets" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "adresse" text;--> statement-breakpoint
ALTER TABLE "chatter_mentions" ADD CONSTRAINT "chatter_mentions_message_id_chatter_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chatter_messages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chatter_mentions" ADD CONSTRAINT "chatter_mentions_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chatter_messages" ADD CONSTRAINT "chatter_messages_auteur_id_utilisateurs_id_fk" FOREIGN KEY ("auteur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chatter_pieces_jointes" ADD CONSTRAINT "chatter_pieces_jointes_message_id_chatter_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chatter_messages"("id") ON DELETE no action ON UPDATE no action;