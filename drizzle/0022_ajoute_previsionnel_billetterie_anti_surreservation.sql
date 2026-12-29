CREATE TYPE "public"."profil_organisation" AS ENUM('auto_entrepreneur', 'association', 'pme');--> statement-breakpoint
CREATE TYPE "public"."statut_billet" AS ENUM('confirme', 'liste_attente', 'annule');--> statement-breakpoint
CREATE TABLE "parametres_financiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profil_organisation" "profil_organisation" DEFAULT 'association' NOT NULL,
	"taux_reserve_urssaf" numeric,
	"taux_reserve_tva" numeric,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "statut" "statut_billet" DEFAULT 'confirme' NOT NULL;--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "rang_liste_attente" integer;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN "sens" text DEFAULT 'sortie' NOT NULL;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN "recurrence" text;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN "actif" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "evenements" ADD COLUMN "capacite" integer;