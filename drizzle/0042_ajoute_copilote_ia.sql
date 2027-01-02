CREATE TYPE "public"."statut_journal_ia" AS ENUM('succes', 'erreur', 'refuse');--> statement-breakpoint
CREATE TABLE "journal_ia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"utilisateur_id" uuid,
	"question" text NOT NULL,
	"outils_appeles" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"reponse_resume" text,
	"statut" "statut_journal_ia" DEFAULT 'succes' NOT NULL,
	"duree_ms" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parametres_ia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"mis_a_jour_le" timestamp DEFAULT now() NOT NULL,
	"mis_a_jour_par_id" uuid
);
--> statement-breakpoint
ALTER TABLE "journal_ia" ADD CONSTRAINT "journal_ia_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parametres_ia" ADD CONSTRAINT "parametres_ia_mis_a_jour_par_id_utilisateurs_id_fk" FOREIGN KEY ("mis_a_jour_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;
