CREATE TYPE "public"."mode_livraison_notification" AS ENUM('temps_reel', 'digest_quotidien');--> statement-breakpoint
CREATE TABLE "parametres_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"logo_url" text,
	"couleur_accent" text,
	"iban" text,
	"mentions_legales" text,
	"prefixe_facture" text DEFAULT 'FAC' NOT NULL,
	"compteur_facture_annee" integer,
	"compteur_facture_valeur" integer DEFAULT 0 NOT NULL,
	"compteur_facture_verrouille" boolean DEFAULT false NOT NULL,
	"prefixe_cerfa" text DEFAULT 'CERFA' NOT NULL,
	"compteur_cerfa_annee" integer,
	"compteur_cerfa_valeur" integer DEFAULT 0 NOT NULL,
	"compteur_cerfa_verrouille" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parametres_paiements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"stripe_cle_publique" text,
	"stripe_cle_secrete" text,
	"stripe_webhook_secret" text,
	"helloasso_client_id" text,
	"helloasso_client_secret" text,
	"helloasso_organisation_slug" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "preferences_notifications" ADD COLUMN "mode_livraison" "mode_livraison_notification" DEFAULT 'temps_reel' NOT NULL;--> statement-breakpoint
ALTER TABLE "parametres_entite" ADD COLUMN "rna" text;--> statement-breakpoint
ALTER TABLE "parametres_financiers" ADD COLUMN "franchise_tva" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "parametres_financiers" ADD COLUMN "eligibilite_cerfa" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "parametres_financiers" ADD COLUMN "exercice_debut" text;--> statement-breakpoint
ALTER TABLE "parametres_financiers" ADD COLUMN "exercice_fin" text;--> statement-breakpoint
ALTER TABLE "parametres_financiers" ADD COLUMN "tva_multi_taux" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "parametres_financiers" ADD COLUMN "tva_exigibilite_encaissement" boolean DEFAULT false NOT NULL;
