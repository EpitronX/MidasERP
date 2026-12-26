CREATE TYPE "public"."type_fil_communaute" AS ENUM('general', 'contribution');--> statement-breakpoint
CREATE TABLE "forum_fils_communaute" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "type_fil_communaute" NOT NULL,
	"contribution_id" uuid,
	"contributeur_id" uuid NOT NULL,
	"titre" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"dernier_message_le" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "forum_fils_communaute_contribution_id_unique" UNIQUE("contribution_id")
);
--> statement-breakpoint
CREATE TABLE "forum_messages_communaute" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fil_id" uuid NOT NULL,
	"contributeur_id" uuid NOT NULL,
	"contenu" text NOT NULL,
	"masque" boolean DEFAULT false NOT NULL,
	"masque_motif" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "forum_messages_communaute_signalements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"signale_par_email" text,
	"motif" text NOT NULL,
	"description" text,
	"statut" "statut_signalement_communaute" DEFAULT 'ouvert' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "forum_fils_communaute" ADD CONSTRAINT "forum_fils_communaute_contribution_id_contributions_communaute_id_fk" FOREIGN KEY ("contribution_id") REFERENCES "public"."contributions_communaute"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_fils_communaute" ADD CONSTRAINT "forum_fils_communaute_contributeur_id_contributeurs_communaute_id_fk" FOREIGN KEY ("contributeur_id") REFERENCES "public"."contributeurs_communaute"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_messages_communaute" ADD CONSTRAINT "forum_messages_communaute_fil_id_forum_fils_communaute_id_fk" FOREIGN KEY ("fil_id") REFERENCES "public"."forum_fils_communaute"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_messages_communaute" ADD CONSTRAINT "forum_messages_communaute_contributeur_id_contributeurs_communaute_id_fk" FOREIGN KEY ("contributeur_id") REFERENCES "public"."contributeurs_communaute"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_messages_communaute_signalements" ADD CONSTRAINT "forum_messages_communaute_signalements_message_id_forum_messages_communaute_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."forum_messages_communaute"("id") ON DELETE cascade ON UPDATE no action;