CREATE TYPE "public"."sens_ecriture" AS ENUM('DEBIT', 'CREDIT');--> statement-breakpoint
CREATE TYPE "public"."sens_normal" AS ENUM('DEBIT', 'CREDIT');--> statement-breakpoint
CREATE TYPE "public"."type_compte" AS ENUM('ACTIF', 'PASSIF', 'PRODUIT', 'CHARGE');--> statement-breakpoint
CREATE TABLE "comptes_comptables" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero" text NOT NULL,
	"nom" text NOT NULL,
	"type" "type_compte" NOT NULL,
	"sens_normal" "sens_normal" NOT NULL,
	"parent_id" uuid,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "comptes_comptables_numero_unique" UNIQUE("numero")
);
--> statement-breakpoint
CREATE TABLE "ecritures_comptables" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"libelle" text NOT NULL,
	"date_ecriture" date NOT NULL,
	"journal" text NOT NULL,
	"origine_type" text NOT NULL,
	"origine_id" uuid NOT NULL,
	"validee" boolean DEFAULT false NOT NULL,
	"validee_par" uuid,
	"validee_le" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lignes_ecriture" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ecriture_id" uuid NOT NULL,
	"compte_id" uuid NOT NULL,
	"sens" "sens_ecriture" NOT NULL,
	"montant" numeric(15, 2) NOT NULL,
	"ordre" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "lignes_ecriture_ecriture_id_ordre_unique" UNIQUE("ecriture_id","ordre")
);
--> statement-breakpoint
ALTER TABLE "comptes_comptables" ADD CONSTRAINT "comptes_comptables_parent_id_comptes_comptables_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."comptes_comptables"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ecritures_comptables" ADD CONSTRAINT "ecritures_comptables_validee_par_utilisateurs_id_fk" FOREIGN KEY ("validee_par") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lignes_ecriture" ADD CONSTRAINT "lignes_ecriture_ecriture_id_ecritures_comptables_id_fk" FOREIGN KEY ("ecriture_id") REFERENCES "public"."ecritures_comptables"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lignes_ecriture" ADD CONSTRAINT "lignes_ecriture_compte_id_comptes_comptables_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes_comptables"("id") ON DELETE no action ON UPDATE no action;