CREATE TYPE "public"."statut_acces_urgence" AS ENUM('en_attente', 'opposee', 'active', 'revoquee', 'expiree');--> statement-breakpoint
CREATE TYPE "public"."statut_retractation" AS ENUM('en_cours', 'exercee', 'expiree');--> statement-breakpoint
CREATE TYPE "public"."type_reglement_consommateur" AS ENUM('billet_en_ligne', 'cotisation_en_ligne', 'autre_vente_a_distance');--> statement-breakpoint
CREATE TABLE "bornes_kiosque" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"pin_hash" text NOT NULL,
	"autorise_adhesion" boolean DEFAULT true NOT NULL,
	"autorise_emargement" boolean DEFAULT true NOT NULL,
	"autorise_billetterie" boolean DEFAULT true NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comptes_bancaires" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"iban_masque" text,
	"est_compte_reserve" boolean DEFAULT false NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contacts_confiance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulaire_id" uuid NOT NULL,
	"contact_utilisateur_id" uuid NOT NULL,
	"delai_carence_heures" integer DEFAULT 72 NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "demandes_acces_urgence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_confiance_id" uuid NOT NULL,
	"statut" "statut_acces_urgence" DEFAULT 'en_attente' NOT NULL,
	"declenchee_le" timestamp DEFAULT now() NOT NULL,
	"delai_carence_heures" integer NOT NULL,
	"expire_carence_le" timestamp NOT NULL,
	"opposee_le" timestamp,
	"activee_le" timestamp,
	"fin_le" timestamp,
	"revoquee_le" timestamp,
	"role_delegue" "role" DEFAULT 'gestionnaire' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parametres_mediation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom_mediateur" text DEFAULT '' NOT NULL,
	"adresse_mediateur" text,
	"site_url_mediateur" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "preferences_affichage" (
	"utilisateur_id" uuid PRIMARY KEY NOT NULL,
	"police_dyslexie" boolean DEFAULT false NOT NULL,
	"palette_daltonisme" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reglements_consommateurs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "type_reglement_consommateur" NOT NULL,
	"contact_id" uuid,
	"reference_id" uuid,
	"montant" numeric NOT NULL,
	"date_vente" timestamp DEFAULT now() NOT NULL,
	"accepte_execution_immediate" boolean DEFAULT false NOT NULL,
	"delai_retractation_expire_le" date,
	"statut_retractation" "statut_retractation",
	"date_exercice_retractation" date,
	"motif_retractation" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "soldes_comptes_bancaires" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"compte_id" uuid NOT NULL,
	"date" date NOT NULL,
	"solde" numeric NOT NULL,
	"saisi_par_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN "compte_bancaire_id" uuid;--> statement-breakpoint
ALTER TABLE "contacts_confiance" ADD CONSTRAINT "contacts_confiance_titulaire_id_utilisateurs_id_fk" FOREIGN KEY ("titulaire_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contacts_confiance" ADD CONSTRAINT "contacts_confiance_contact_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("contact_utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "demandes_acces_urgence" ADD CONSTRAINT "demandes_acces_urgence_contact_confiance_id_contacts_confiance_id_fk" FOREIGN KEY ("contact_confiance_id") REFERENCES "public"."contacts_confiance"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferences_affichage" ADD CONSTRAINT "preferences_affichage_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reglements_consommateurs" ADD CONSTRAINT "reglements_consommateurs_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "soldes_comptes_bancaires" ADD CONSTRAINT "soldes_comptes_bancaires_compte_id_comptes_bancaires_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes_bancaires"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "soldes_comptes_bancaires" ADD CONSTRAINT "soldes_comptes_bancaires_saisi_par_id_utilisateurs_id_fk" FOREIGN KEY ("saisi_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "echeances" ADD CONSTRAINT "echeances_compte_bancaire_id_comptes_bancaires_id_fk" FOREIGN KEY ("compte_bancaire_id") REFERENCES "public"."comptes_bancaires"("id") ON DELETE no action ON UPDATE no action;