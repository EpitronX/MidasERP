CREATE TYPE "public"."demande_approbation_statut" AS ENUM('en_attente', 'approuvee', 'rejetee');--> statement-breakpoint
CREATE TYPE "public"."demande_approbation_type" AS ENUM('paiement', 'mouvement', 'avoir_facture');--> statement-breakpoint
CREATE TABLE "demandes_approbation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type_entite" "demande_approbation_type" NOT NULL,
	"montant" numeric NOT NULL,
	"donnees" jsonb NOT NULL,
	"statut" "demande_approbation_statut" DEFAULT 'en_attente' NOT NULL,
	"motif_rejet" text,
	"demande_par_id" uuid,
	"traite_par_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"traite_le" timestamp
);
--> statement-breakpoint
CREATE TABLE "parametres_approbation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"montant_seuil" numeric,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "demandes_approbation" ADD CONSTRAINT "demandes_approbation_demande_par_id_utilisateurs_id_fk" FOREIGN KEY ("demande_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demandes_approbation" ADD CONSTRAINT "demandes_approbation_traite_par_id_utilisateurs_id_fk" FOREIGN KEY ("traite_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;