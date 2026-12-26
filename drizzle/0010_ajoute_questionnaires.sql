CREATE TYPE "public"."statut_questionnaire" AS ENUM('brouillon', 'publie', 'ferme');--> statement-breakpoint
CREATE TYPE "public"."type_question" AS ENUM('texte_court', 'texte_long', 'choix_unique', 'choix_multiple', 'echelle', 'oui_non');--> statement-breakpoint
CREATE TABLE "questionnaire_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"questionnaire_id" uuid NOT NULL,
	"ordre" integer DEFAULT 0 NOT NULL,
	"type" "type_question" NOT NULL,
	"libelle" text NOT NULL,
	"obligatoire" boolean DEFAULT false NOT NULL,
	"options" text,
	"echelle_min" integer,
	"echelle_max" integer
);
--> statement-breakpoint
CREATE TABLE "questionnaire_reponse_valeurs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reponse_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"valeur" text
);
--> statement-breakpoint
CREATE TABLE "questionnaire_reponses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"questionnaire_id" uuid NOT NULL,
	"utilisateur_id" uuid,
	"soumis_le" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "questionnaires" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titre" text NOT NULL,
	"description" text,
	"statut" "statut_questionnaire" DEFAULT 'brouillon' NOT NULL,
	"cree_par_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "questionnaire_questions" ADD CONSTRAINT "questionnaire_questions_questionnaire_id_questionnaires_id_fk" FOREIGN KEY ("questionnaire_id") REFERENCES "public"."questionnaires"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questionnaire_reponse_valeurs" ADD CONSTRAINT "questionnaire_reponse_valeurs_reponse_id_questionnaire_reponses_id_fk" FOREIGN KEY ("reponse_id") REFERENCES "public"."questionnaire_reponses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questionnaire_reponse_valeurs" ADD CONSTRAINT "questionnaire_reponse_valeurs_question_id_questionnaire_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questionnaire_questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questionnaire_reponses" ADD CONSTRAINT "questionnaire_reponses_questionnaire_id_questionnaires_id_fk" FOREIGN KEY ("questionnaire_id") REFERENCES "public"."questionnaires"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questionnaire_reponses" ADD CONSTRAINT "questionnaire_reponses_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questionnaires" ADD CONSTRAINT "questionnaires_cree_par_id_utilisateurs_id_fk" FOREIGN KEY ("cree_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;