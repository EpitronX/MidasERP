CREATE TYPE "public"."statut_rapprochement" AS ENUM('a_rapprocher', 'rapproche', 'ignoree');--> statement-breakpoint
CREATE TABLE "dons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"donateur_id" uuid,
	"montant" numeric NOT NULL,
	"date_don" date,
	"commentaire" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "releves_bancaires_imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom_fichier" text NOT NULL,
	"format" text NOT NULL,
	"nombre_lignes" integer DEFAULT 0 NOT NULL,
	"importe_par_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "releves_bancaires_lignes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"import_id" uuid NOT NULL,
	"date_operation" date NOT NULL,
	"libelle" text NOT NULL,
	"montant" numeric NOT NULL,
	"statut_rapprochement" "statut_rapprochement" DEFAULT 'a_rapprocher' NOT NULL,
	"cotisation_id" uuid,
	"don_id" uuid,
	"reference_facture" text,
	"rapproche_par_id" uuid,
	"rapproche_le" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dons" ADD CONSTRAINT "dons_donateur_id_contacts_id_fk" FOREIGN KEY ("donateur_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "releves_bancaires_imports" ADD CONSTRAINT "releves_bancaires_imports_importe_par_id_utilisateurs_id_fk" FOREIGN KEY ("importe_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "releves_bancaires_lignes" ADD CONSTRAINT "releves_bancaires_lignes_import_id_releves_bancaires_imports_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."releves_bancaires_imports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "releves_bancaires_lignes" ADD CONSTRAINT "releves_bancaires_lignes_cotisation_id_cotisations_id_fk" FOREIGN KEY ("cotisation_id") REFERENCES "public"."cotisations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "releves_bancaires_lignes" ADD CONSTRAINT "releves_bancaires_lignes_don_id_dons_id_fk" FOREIGN KEY ("don_id") REFERENCES "public"."dons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "releves_bancaires_lignes" ADD CONSTRAINT "releves_bancaires_lignes_rapproche_par_id_utilisateurs_id_fk" FOREIGN KEY ("rapproche_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;