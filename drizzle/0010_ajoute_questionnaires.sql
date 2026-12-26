CREATE TYPE "public"."questionnaire_statut" AS ENUM('brouillon', 'publie', 'archive');--> statement-breakpoint
CREATE TYPE "public"."type_question" AS ENUM('texte_court', 'texte_long', 'choix_unique', 'choix_multiple', 'echelle', 'date', 'email');--> statement-breakpoint
CREATE TABLE "questionnaires" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titre" text NOT NULL,
	"description" text,
	"statut" "questionnaire_statut" DEFAULT 'brouillon' NOT NULL,
	"acces_public" boolean DEFAULT false NOT NULL,
	"modele" text,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "questions_questionnaire" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"questionnaire_id" uuid NOT NULL,
	"ordre" integer DEFAULT 0 NOT NULL,
	"type" "type_question" NOT NULL,
	"libelle" text NOT NULL,
	"obligatoire" boolean DEFAULT false NOT NULL,
	"options" text
);
--> statement-breakpoint
CREATE TABLE "reponses_questionnaire" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"questionnaire_id" uuid NOT NULL,
	"repondant_nom" text,
	"repondant_email" text,
	"soumis_le" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reponses_valeurs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reponse_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"valeur" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "questionnaires" ADD CONSTRAINT "questionnaires_created_by_utilisateurs_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions_questionnaire" ADD CONSTRAINT "questions_questionnaire_questionnaire_id_questionnaires_id_fk" FOREIGN KEY ("questionnaire_id") REFERENCES "public"."questionnaires"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reponses_questionnaire" ADD CONSTRAINT "reponses_questionnaire_questionnaire_id_questionnaires_id_fk" FOREIGN KEY ("questionnaire_id") REFERENCES "public"."questionnaires"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reponses_valeurs" ADD CONSTRAINT "reponses_valeurs_reponse_id_reponses_questionnaire_id_fk" FOREIGN KEY ("reponse_id") REFERENCES "public"."reponses_questionnaire"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reponses_valeurs" ADD CONSTRAINT "reponses_valeurs_question_id_questions_questionnaire_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions_questionnaire"("id") ON DELETE cascade ON UPDATE no action;