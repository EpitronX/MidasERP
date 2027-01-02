CREATE TYPE "public"."type_import_solde" AS ENUM('contacts', 'materiel', 'tresorerie');--> statement-breakpoint
CREATE TABLE "devises" (
	"code" text PRIMARY KEY NOT NULL,
	"libelle" text NOT NULL,
	"symbole" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "imports_solde_ouverture" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "type_import_solde" NOT NULL,
	"nombre_lignes" integer NOT NULL,
	"nombre_erreurs" integer DEFAULT 0 NOT NULL,
	"effectue_par_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parametres_entite" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"forme_juridique" text,
	"siret" text,
	"adresse_ligne_1" text,
	"adresse_ligne_2" text,
	"code_postal" text,
	"ville" text,
	"pays" text DEFAULT 'France' NOT NULL,
	"tva_intracommunautaire" text,
	"telephone" text,
	"email" text,
	"site_web" text,
	"devise_reference" text DEFAULT 'EUR' NOT NULL,
	"onboarding_termine_le" timestamp,
	"mis_a_jour_le" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "taux_change" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"devise_code" text NOT NULL,
	"taux" numeric NOT NULL,
	"date_effet" date NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "taux_tva" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"libelle" text NOT NULL,
	"taux" numeric NOT NULL,
	"par_defaut" boolean DEFAULT false NOT NULL,
	"actif" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "traductions_interface" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cle" text NOT NULL,
	"langue" text NOT NULL,
	"valeur" text NOT NULL,
	"traduit_le" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "traductions_interface_cle_langue_unique" UNIQUE("cle","langue")
);
--> statement-breakpoint
ALTER TABLE "artistes" ADD COLUMN "langue" text;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "langue" text;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "origine_import_id" uuid;--> statement-breakpoint
ALTER TABLE "materiel" ADD COLUMN "origine_import_id" uuid;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "devise" text DEFAULT 'EUR' NOT NULL;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "taux_change_id" uuid;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "taux_applique" numeric;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "origine_import_id" uuid;--> statement-breakpoint
ALTER TABLE "paiements" ADD COLUMN "devise" text DEFAULT 'EUR' NOT NULL;--> statement-breakpoint
ALTER TABLE "paiements" ADD COLUMN "taux_change_id" uuid;--> statement-breakpoint
ALTER TABLE "paiements" ADD COLUMN "taux_applique" numeric;--> statement-breakpoint
ALTER TABLE "imports_solde_ouverture" ADD CONSTRAINT "imports_solde_ouverture_effectue_par_id_utilisateurs_id_fk" FOREIGN KEY ("effectue_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taux_change" ADD CONSTRAINT "taux_change_devise_code_devises_code_fk" FOREIGN KEY ("devise_code") REFERENCES "public"."devises"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mouvements" ADD CONSTRAINT "mouvements_taux_change_id_taux_change_id_fk" FOREIGN KEY ("taux_change_id") REFERENCES "public"."taux_change"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_taux_change_id_taux_change_id_fk" FOREIGN KEY ("taux_change_id") REFERENCES "public"."taux_change"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
INSERT INTO "devises" ("code", "libelle", "symbole") VALUES
	('EUR', 'Euro', '€'),
	('USD', 'Dollar américain', '$'),
	('CHF', 'Franc suisse', 'CHF'),
	('GBP', 'Livre sterling', '£')
ON CONFLICT ("code") DO NOTHING;
