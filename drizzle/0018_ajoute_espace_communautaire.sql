CREATE TYPE "public"."role_communaute" AS ENUM('contributeur', 'moderateur');--> statement-breakpoint
CREATE TYPE "public"."statut_contribution_communaute" AS ENUM('soumis', 'publie', 'rejete', 'suspendu');--> statement-breakpoint
CREATE TYPE "public"."statut_signalement_communaute" AS ENUM('ouvert', 'traite', 'rejete');--> statement-breakpoint
CREATE TYPE "public"."type_contenu_communaute" AS ENUM('module', 'questionnaire');--> statement-breakpoint
CREATE TABLE "contributeurs_communaute" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"mot_de_passe_hash" text NOT NULL,
	"nom_affiche" text NOT NULL,
	"role" "role_communaute" DEFAULT 'contributeur' NOT NULL,
	"client_id" uuid,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "contributeurs_communaute_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "contributions_communaute" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contributeur_id" uuid NOT NULL,
	"type" "type_contenu_communaute" NOT NULL,
	"titre" text NOT NULL,
	"description" text NOT NULL,
	"url_ressource" text,
	"version" text,
	"statut" "statut_contribution_communaute" DEFAULT 'soumis' NOT NULL,
	"motif_decision" text,
	"vues" integer DEFAULT 0 NOT NULL,
	"publie_le" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contributions_communaute_signalements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contribution_id" uuid NOT NULL,
	"signale_par_email" text,
	"motif" text NOT NULL,
	"description" text,
	"statut" "statut_signalement_communaute" DEFAULT 'ouvert' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contributeurs_communaute" ADD CONSTRAINT "contributeurs_communaute_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributions_communaute" ADD CONSTRAINT "contributions_communaute_contributeur_id_contributeurs_communaute_id_fk" FOREIGN KEY ("contributeur_id") REFERENCES "public"."contributeurs_communaute"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributions_communaute_signalements" ADD CONSTRAINT "contributions_communaute_signalements_contribution_id_contributions_communaute_id_fk" FOREIGN KEY ("contribution_id") REFERENCES "public"."contributions_communaute"("id") ON DELETE cascade ON UPDATE no action;