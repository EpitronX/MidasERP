CREATE TYPE "public"."activite_auto_entrepreneur" AS ENUM('vente_marchandises', 'prestations_bic', 'prestations_bnc', 'liberale_cipav');--> statement-breakpoint
CREATE TYPE "public"."profil_organisation" AS ENUM('auto_entrepreneur', 'association', 'pme');--> statement-breakpoint
CREATE TYPE "public"."regime_tva" AS ENUM('franchise_base', 'reel');--> statement-breakpoint
CREATE TYPE "public"."tva_exigibilite" AS ENUM('encaissements', 'debits');--> statement-breakpoint
ALTER TYPE "public"."role" ADD VALUE 'expert_comptable';--> statement-breakpoint
CREATE TABLE "parametres_organisation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profil" "profil_organisation" DEFAULT 'association' NOT NULL,
	"activite_auto_entrepreneur" "activite_auto_entrepreneur",
	"regime_tva" "regime_tva" DEFAULT 'franchise_base' NOT NULL,
	"tva_exigibilite" "tva_exigibilite" DEFAULT 'debits' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "budget" ADD COLUMN "financement_id" uuid;--> statement-breakpoint
ALTER TABLE "budget" ADD CONSTRAINT "budget_financement_id_financements_id_fk" FOREIGN KEY ("financement_id") REFERENCES "public"."financements"("id") ON DELETE no action ON UPDATE no action;