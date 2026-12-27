CREATE TYPE "public"."facture_serie" AS ENUM('facture', 'avoir');--> statement-breakpoint
CREATE TYPE "public"."facture_statut" AS ENUM('brouillon', 'validee', 'avoir');--> statement-breakpoint
CREATE TABLE "factures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero" text,
	"statut" "facture_statut" DEFAULT 'brouillon' NOT NULL,
	"contact_id" uuid,
	"evenement_id" uuid,
	"lignes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"taux_tva" numeric DEFAULT '20' NOT NULL,
	"montant_ht" numeric,
	"montant_tva" numeric,
	"montant_ttc" numeric,
	"montant_regle" numeric DEFAULT '0' NOT NULL,
	"date_emission" date,
	"date_echeance" date,
	"facture_origine_id" uuid,
	"motif_avoir" text,
	"cree_par_id" uuid,
	"validee_par_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"validee_le" timestamp,
	CONSTRAINT "factures_numero_unique" UNIQUE("numero")
);
--> statement-breakpoint
CREATE TABLE "factures_compteurs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"serie" "facture_serie" NOT NULL,
	"annee" integer NOT NULL,
	"dernier_numero" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "factures_compteurs_serie_annee_unique" UNIQUE("serie","annee")
);
--> statement-breakpoint
CREATE TABLE "parametres_facturation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom_emetteur" text DEFAULT '' NOT NULL,
	"adresse_emetteur" text,
	"siret" text,
	"tva_intracommunautaire" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "factures" ADD CONSTRAINT "factures_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "factures" ADD CONSTRAINT "factures_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "factures" ADD CONSTRAINT "factures_facture_origine_id_factures_id_fk" FOREIGN KEY ("facture_origine_id") REFERENCES "public"."factures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "factures" ADD CONSTRAINT "factures_cree_par_id_utilisateurs_id_fk" FOREIGN KEY ("cree_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "factures" ADD CONSTRAINT "factures_validee_par_id_utilisateurs_id_fk" FOREIGN KEY ("validee_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;