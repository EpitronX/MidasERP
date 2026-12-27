CREATE TYPE "public"."mode_notification" AS ENUM('temps_reel', 'resume_quotidien');--> statement-breakpoint
CREATE TABLE "impersonations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"administrateur_id" uuid NOT NULL,
	"utilisateur_cible_id" uuid NOT NULL,
	"debut_le" timestamp DEFAULT now() NOT NULL,
	"expire_le" timestamp NOT NULL,
	"fin_le" timestamp
);
--> statement-breakpoint
CREATE TABLE "maintenances_planifiees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"debut_prevu_le" timestamp NOT NULL,
	"message" text NOT NULL,
	"cree_par_id" uuid NOT NULL,
	"annulee_le" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"utilisateur_id" uuid NOT NULL,
	"categorie" text NOT NULL,
	"titre" text NOT NULL,
	"corps" text NOT NULL,
	"url" text,
	"lu" boolean DEFAULT false NOT NULL,
	"resume_envoye_le" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "preferences_notifications" ADD COLUMN "mode" "mode_notification" DEFAULT 'temps_reel' NOT NULL;--> statement-breakpoint
ALTER TABLE "impersonations" ADD CONSTRAINT "impersonations_administrateur_id_utilisateurs_id_fk" FOREIGN KEY ("administrateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "impersonations" ADD CONSTRAINT "impersonations_utilisateur_cible_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_cible_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenances_planifiees" ADD CONSTRAINT "maintenances_planifiees_cree_par_id_utilisateurs_id_fk" FOREIGN KEY ("cree_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;