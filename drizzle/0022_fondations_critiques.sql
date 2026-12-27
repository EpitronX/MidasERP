CREATE TYPE "public"."audit_action" AS ENUM('creation', 'modification', 'suppression');--> statement-breakpoint
CREATE TYPE "public"."statut_livraison_webhook" AS ENUM('en_attente', 'succes', 'echec_definitif');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"horodatage" timestamp DEFAULT now() NOT NULL,
	"utilisateur_id" uuid,
	"utilisateur_role" text,
	"cle_api_id" uuid,
	"action" "audit_action" NOT NULL,
	"table_metier" text NOT NULL,
	"entite_id" uuid NOT NULL,
	"avant" jsonb,
	"apres" jsonb,
	"chemin" text,
	"adresse_ip" text
);
--> statement-breakpoint
CREATE TABLE "webhooks_abonnements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"url" text NOT NULL,
	"evenements" text[] NOT NULL,
	"secret" text NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "webhooks_livraisons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"abonnement_id" uuid NOT NULL,
	"evenement" text NOT NULL,
	"charge" jsonb NOT NULL,
	"statut" "statut_livraison_webhook" DEFAULT 'en_attente' NOT NULL,
	"tentatives" integer DEFAULT 0 NOT NULL,
	"prochaine_tentative" timestamp DEFAULT now() NOT NULL,
	"dernier_code_reponse" integer,
	"derniere_erreur" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "adherents" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "artistes" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "budget" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "consentements" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "cotisations" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "echanges" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "evenements" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "financements" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "lieux" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "materiel" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "paiements" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "webhooks_livraisons" ADD CONSTRAINT "webhooks_livraisons_abonnement_id_webhooks_abonnements_id_fk" FOREIGN KEY ("abonnement_id") REFERENCES "public"."webhooks_abonnements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_log_entite_idx" ON "audit_log" ("table_metier", "entite_id");--> statement-breakpoint
CREATE INDEX "audit_log_horodatage_idx" ON "audit_log" ("horodatage");--> statement-breakpoint
CREATE INDEX "webhooks_livraisons_a_traiter_idx" ON "webhooks_livraisons" ("statut", "prochaine_tentative");--> statement-breakpoint
-- Immuabilité du journal d'audit : interdit toute modification ou
-- suppression d'une ligne, quel que soit le rôle applicatif utilisé.
-- Seul un INSERT est possible ; une correction se fait par une nouvelle
-- ligne, jamais par retouche d'une ligne existante.
CREATE OR REPLACE FUNCTION interdire_modification_audit_log()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log est immuable : % interdit sur une ligne existante', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER audit_log_immuable
  BEFORE UPDATE OR DELETE ON "audit_log"
  FOR EACH ROW EXECUTE FUNCTION interdire_modification_audit_log();