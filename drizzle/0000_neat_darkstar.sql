CREATE TYPE "public"."cycle_facturation" AS ENUM('mensuel', 'annuel');--> statement-breakpoint
CREATE TYPE "public"."palier" AS ENUM('decouverte', 'essentiel', 'pro', 'custom');--> statement-breakpoint
CREATE TYPE "public"."priorite_ticket" AS ENUM('basse', 'normale', 'haute', 'bloquante');--> statement-breakpoint
CREATE TYPE "public"."statut_abonnement" AS ENUM('essai', 'actif', 'expire', 'annule');--> statement-breakpoint
CREATE TYPE "public"."statut_ticket" AS ENUM('ouvert', 'en_cours', 'resolu', 'ferme');--> statement-breakpoint
CREATE TYPE "public"."type_structure" AS ENUM('association', 'pme', 'tiers_lieu');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('administrateur', 'gestionnaire', 'mc', 'artiste');--> statement-breakpoint
CREATE TABLE "abonnements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"palier" "palier" NOT NULL,
	"cycle_facturation" "cycle_facturation",
	"statut" "statut_abonnement" DEFAULT 'essai' NOT NULL,
	"date_debut" timestamp DEFAULT now() NOT NULL,
	"date_fin" timestamp,
	"mise_a_jour_automatique" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"type_structure" "type_structure" NOT NULL,
	"chiffre_affaires_annuel" numeric,
	"email" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deploiements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"derniere_verification" timestamp
);
--> statement-breakpoint
CREATE TABLE "erreurs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deploiement_id" uuid,
	"version_numero" text NOT NULL,
	"fonction_en_echec" text,
	"horodatage" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "paliers_tarifs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"palier" "palier" NOT NULL,
	"type_structure" "type_structure" NOT NULL,
	"prix_mensuel" numeric,
	"prix_annuel" numeric
);
--> statement-breakpoint
CREATE TABLE "tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"sujet" text NOT NULL,
	"description" text,
	"statut" "statut_ticket" DEFAULT 'ouvert' NOT NULL,
	"priorite" "priorite_ticket" DEFAULT 'normale' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero" text NOT NULL,
	"schema" integer NOT NULL,
	"date_publication" timestamp DEFAULT now() NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "adherents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_id" uuid,
	"date_adhesion" date NOT NULL,
	"alerte" boolean DEFAULT false NOT NULL,
	"rang_alerte" integer
);
--> statement-breakpoint
CREATE TABLE "artistes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"email" text,
	"telephone" text,
	"statut_social" text,
	"justificatif_statut" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "billets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evenement_id" uuid NOT NULL,
	"contact_id" uuid,
	"prix" numeric NOT NULL,
	"date_achat" timestamp DEFAULT now() NOT NULL,
	"source" text
);
--> statement-breakpoint
CREATE TABLE "budget" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"annee" integer NOT NULL,
	"poste" text NOT NULL,
	"sens" text NOT NULL,
	"montant_prevu" numeric NOT NULL,
	"alerte" boolean DEFAULT false NOT NULL,
	"rang_alerte" integer
);
--> statement-breakpoint
CREATE TABLE "consentements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_id" uuid NOT NULL,
	"type" text NOT NULL,
	"accorde" boolean NOT NULL,
	"date" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"email" text,
	"telephone" text,
	"accepte_emails" boolean DEFAULT true NOT NULL,
	"date_consentement" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cotisations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"adherent_id" uuid NOT NULL,
	"annee" integer NOT NULL,
	"montant" numeric NOT NULL,
	"date_paiement" date
);
--> statement-breakpoint
CREATE TABLE "echanges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_id" uuid,
	"date" timestamp DEFAULT now() NOT NULL,
	"canal" text,
	"resume" text
);
--> statement-breakpoint
CREATE TABLE "echeances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"libelle" text NOT NULL,
	"date_echeance" date NOT NULL,
	"montant" numeric,
	"alerte" boolean DEFAULT false NOT NULL,
	"rang_alerte" integer
);
--> statement-breakpoint
CREATE TABLE "evenements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"date" date NOT NULL,
	"lieu_id" uuid,
	"statut" text DEFAULT 'prevu' NOT NULL,
	"archive" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evenements_artistes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evenement_id" uuid NOT NULL,
	"artiste_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "financements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organisme" text NOT NULL,
	"montant_demande" numeric,
	"montant_obtenu" numeric,
	"statut" text DEFAULT 'demande' NOT NULL,
	"alerte" boolean DEFAULT false NOT NULL,
	"rang_alerte" integer
);
--> statement-breakpoint
CREATE TABLE "lieux" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"adresse" text,
	"ville" text,
	"capacite" integer,
	"contact" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "materiel" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"etat" text,
	"localisation" text,
	"alerte" boolean DEFAULT false NOT NULL,
	"rang_alerte" integer
);
--> statement-breakpoint
CREATE TABLE "mouvements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"date" date NOT NULL,
	"poste" text NOT NULL,
	"sens" text NOT NULL,
	"montant" numeric NOT NULL,
	"justificatif" text,
	"rapproche" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "paiements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evenement_id" uuid,
	"artiste_id" uuid,
	"role" text,
	"montant_saisi" numeric,
	"montant_calcule" numeric,
	"facture_recue" boolean DEFAULT false NOT NULL,
	"reference_facture" text,
	"date_versement" date
);
--> statement-breakpoint
CREATE TABLE "utilisateurs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"email" text NOT NULL,
	"mot_de_passe_hash" text NOT NULL,
	"role" "role" NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "utilisateurs_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deploiements" ADD CONSTRAINT "deploiements_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deploiements" ADD CONSTRAINT "deploiements_version_id_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erreurs" ADD CONSTRAINT "erreurs_deploiement_id_deploiements_id_fk" FOREIGN KEY ("deploiement_id") REFERENCES "public"."deploiements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adherents" ADD CONSTRAINT "adherents_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billets" ADD CONSTRAINT "billets_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billets" ADD CONSTRAINT "billets_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consentements" ADD CONSTRAINT "consentements_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cotisations" ADD CONSTRAINT "cotisations_adherent_id_adherents_id_fk" FOREIGN KEY ("adherent_id") REFERENCES "public"."adherents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "echanges" ADD CONSTRAINT "echanges_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evenements" ADD CONSTRAINT "evenements_lieu_id_lieux_id_fk" FOREIGN KEY ("lieu_id") REFERENCES "public"."lieux"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evenements_artistes" ADD CONSTRAINT "evenements_artistes_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evenements_artistes" ADD CONSTRAINT "evenements_artistes_artiste_id_artistes_id_fk" FOREIGN KEY ("artiste_id") REFERENCES "public"."artistes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_artiste_id_artistes_id_fk" FOREIGN KEY ("artiste_id") REFERENCES "public"."artistes"("id") ON DELETE no action ON UPDATE no action;