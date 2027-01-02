CREATE TYPE "public"."decision_doublon" AS ENUM('en_attente', 'fusionner', 'distinguer');--> statement-breakpoint
CREATE TYPE "public"."niveau_recherche" AS ENUM('debutants', 'confirmes', 'tous');--> statement-breakpoint
CREATE TYPE "public"."statut_affiliation" AS ENUM('demandee', 'validee', 'refusee');--> statement-breakpoint
CREATE TYPE "public"."statut_evenement" AS ENUM('confirme', 'provisoire', 'detecte_a_confirmer');--> statement-breakpoint
CREATE TYPE "public"."type_remuneration" AS ENUM('cachet', 'chapeau', 'benevole', 'non_precise');--> statement-breakpoint
CREATE TABLE "abonnements_alertes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"zone" text,
	"type_alerte" text DEFAULT 'digest_hebdomadaire' NOT NULL,
	"consentement_le" timestamp DEFAULT now() NOT NULL,
	"jeton_desinscription" uuid DEFAULT gen_random_uuid() NOT NULL,
	"actif" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "affiliations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"structure_id" uuid,
	"lieu_id" uuid,
	"role" text DEFAULT 'contributeur' NOT NULL,
	"statut" "statut_affiliation" DEFAULT 'demandee' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "connecteurs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"structure_id" uuid NOT NULL,
	"type" text NOT NULL,
	"url" text,
	"actif" boolean DEFAULT true NOT NULL,
	"autorisation_verifiee" boolean DEFAULT false NOT NULL,
	"derniere_collecte_le" timestamp,
	"derniere_erreur" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "doublons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evenement_a_id" uuid NOT NULL,
	"evenement_b_id" uuid NOT NULL,
	"score" numeric(4, 3) NOT NULL,
	"decision" "decision_doublon" DEFAULT 'en_attente' NOT NULL,
	"decide_le" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evenements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"structure_id" uuid,
	"lieu_id" uuid,
	"date" date NOT NULL,
	"heure" time,
	"titre" text NOT NULL,
	"titre_normalise" text NOT NULL,
	"discipline" text DEFAULT 'stand-up' NOT NULL,
	"statut" "statut_evenement" DEFAULT 'provisoire' NOT NULL,
	"places_humoristes" integer,
	"type_remuneration" "type_remuneration" DEFAULT 'non_precise',
	"niveau_recherche" "niveau_recherche",
	"lien_billetterie" text,
	"saisie_manuelle" boolean DEFAULT true NOT NULL,
	"retire" boolean DEFAULT false NOT NULL,
	"retire_confirmations" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "journal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action" text NOT NULL,
	"cible" text,
	"auteur_email" text,
	"details" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lieux" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"nom_normalise" text NOT NULL,
	"ville" text,
	"adresse" text,
	"latitude" numeric(9, 6),
	"longitude" numeric(9, 6),
	"geocode_le" timestamp,
	"retire" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lieux_alias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lieu_id" uuid NOT NULL,
	"alias" text NOT NULL,
	"alias_normalise" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "residences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lieu_id" uuid NOT NULL,
	"structure_id" uuid NOT NULL,
	"jour_recurrent" integer,
	"debut" date NOT NULL,
	"fin" date,
	"statut" text DEFAULT 'actif' NOT NULL,
	"retire" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sources_evenement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evenement_id" uuid NOT NULL,
	"connecteur" text NOT NULL,
	"identifiant_source" text,
	"url" text,
	"derniere_vue_le" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "structures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"ville" text,
	"zone" text,
	"contact_public" text,
	"site_web" text,
	"reseaux_sociaux" text,
	"retire" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "affiliations" ADD CONSTRAINT "affiliations_structure_id_structures_id_fk" FOREIGN KEY ("structure_id") REFERENCES "public"."structures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "affiliations" ADD CONSTRAINT "affiliations_lieu_id_lieux_id_fk" FOREIGN KEY ("lieu_id") REFERENCES "public"."lieux"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connecteurs" ADD CONSTRAINT "connecteurs_structure_id_structures_id_fk" FOREIGN KEY ("structure_id") REFERENCES "public"."structures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doublons" ADD CONSTRAINT "doublons_evenement_a_id_evenements_id_fk" FOREIGN KEY ("evenement_a_id") REFERENCES "public"."evenements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "doublons" ADD CONSTRAINT "doublons_evenement_b_id_evenements_id_fk" FOREIGN KEY ("evenement_b_id") REFERENCES "public"."evenements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evenements" ADD CONSTRAINT "evenements_structure_id_structures_id_fk" FOREIGN KEY ("structure_id") REFERENCES "public"."structures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evenements" ADD CONSTRAINT "evenements_lieu_id_lieux_id_fk" FOREIGN KEY ("lieu_id") REFERENCES "public"."lieux"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lieux_alias" ADD CONSTRAINT "lieux_alias_lieu_id_lieux_id_fk" FOREIGN KEY ("lieu_id") REFERENCES "public"."lieux"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "residences" ADD CONSTRAINT "residences_lieu_id_lieux_id_fk" FOREIGN KEY ("lieu_id") REFERENCES "public"."lieux"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "residences" ADD CONSTRAINT "residences_structure_id_structures_id_fk" FOREIGN KEY ("structure_id") REFERENCES "public"."structures"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sources_evenement" ADD CONSTRAINT "sources_evenement_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE no action ON UPDATE no action;