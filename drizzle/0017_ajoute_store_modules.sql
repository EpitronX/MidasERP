CREATE TYPE "public"."statut_commande_module" AS ENUM('en_attente', 'payee', 'echouee', 'remboursee');--> statement-breakpoint
CREATE TYPE "public"."statut_module" AS ENUM('brouillon', 'soumis', 'en_revue', 'approuve', 'rejete', 'suspendu');--> statement-breakpoint
CREATE TYPE "public"."statut_signalement" AS ENUM('ouvert', 'en_cours', 'resolu', 'rejete');--> statement-breakpoint
CREATE TABLE "abonnements_modules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"module_id" uuid NOT NULL,
	"prix_mensuel_centimes" integer NOT NULL,
	"stripe_subscription_id" text,
	"actif" boolean DEFAULT true NOT NULL,
	"date_debut" timestamp DEFAULT now() NOT NULL,
	"date_fin" timestamp,
	CONSTRAINT "abonnements_modules_client_id_module_id_unique" UNIQUE("client_id","module_id")
);
--> statement-breakpoint
CREATE TABLE "auteurs_modules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "auteurs_modules_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "commandes_modules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"statut" "statut_commande_module" DEFAULT 'en_attente' NOT NULL,
	"montant_total_centimes" integer NOT NULL,
	"devise" text DEFAULT 'eur' NOT NULL,
	"stripe_session_id" text,
	"stripe_subscription_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"payee_le" timestamp
);
--> statement-breakpoint
CREATE TABLE "guideline_modules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" text NOT NULL,
	"contenu" text NOT NULL,
	"mis_a_jour_le" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lignes_commande_modules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"commande_id" uuid NOT NULL,
	"module_id" uuid NOT NULL,
	"prix_unitaire_centimes" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "modules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auteur_id" uuid,
	"nom" text NOT NULL,
	"slug" text NOT NULL,
	"description" text NOT NULL,
	"categorie" text,
	"prix_mensuel_centimes" integer,
	"statut" "statut_module" DEFAULT 'brouillon' NOT NULL,
	"version_guideline_acceptee" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"soumis_le" timestamp,
	"valide_le" timestamp,
	CONSTRAINT "modules_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "modules_signalements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"module_id" uuid NOT NULL,
	"email_signalant" text,
	"motif" text NOT NULL,
	"description" text,
	"statut" "statut_signalement" DEFAULT 'ouvert' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"traite_par" uuid,
	"traite_le" timestamp
);
--> statement-breakpoint
CREATE TABLE "modules_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"module_id" uuid NOT NULL,
	"numero" text NOT NULL,
	"notes" text,
	"chemin_package" text,
	"capacites_demandees" text[] DEFAULT '{}' NOT NULL,
	"capacites_approuvees" text[] DEFAULT '{}' NOT NULL,
	"wasm_chemin" text,
	"wasm_hache_sha256" text,
	"statut" "statut_module" DEFAULT 'en_revue' NOT NULL,
	"soumis_le" timestamp DEFAULT now() NOT NULL,
	"revu_par" uuid,
	"revu_le" timestamp,
	"commentaire_revue" text,
	CONSTRAINT "modules_versions_module_id_numero_unique" UNIQUE("module_id","numero")
);
--> statement-breakpoint
CREATE TABLE "revenus_auteurs_modules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"module_id" uuid NOT NULL,
	"commande_id" uuid,
	"montant_brut_centimes" integer NOT NULL,
	"part_auteur_pourcent" integer DEFAULT 70 NOT NULL,
	"montant_auteur_centimes" integer NOT NULL,
	"verse" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"verse_le" timestamp
);
--> statement-breakpoint
ALTER TABLE "abonnements_modules" ADD CONSTRAINT "abonnements_modules_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "abonnements_modules" ADD CONSTRAINT "abonnements_modules_module_id_modules_id_fk" FOREIGN KEY ("module_id") REFERENCES "public"."modules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commandes_modules" ADD CONSTRAINT "commandes_modules_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lignes_commande_modules" ADD CONSTRAINT "lignes_commande_modules_commande_id_commandes_modules_id_fk" FOREIGN KEY ("commande_id") REFERENCES "public"."commandes_modules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lignes_commande_modules" ADD CONSTRAINT "lignes_commande_modules_module_id_modules_id_fk" FOREIGN KEY ("module_id") REFERENCES "public"."modules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modules" ADD CONSTRAINT "modules_auteur_id_auteurs_modules_id_fk" FOREIGN KEY ("auteur_id") REFERENCES "public"."auteurs_modules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modules_signalements" ADD CONSTRAINT "modules_signalements_module_id_modules_id_fk" FOREIGN KEY ("module_id") REFERENCES "public"."modules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modules_versions" ADD CONSTRAINT "modules_versions_module_id_modules_id_fk" FOREIGN KEY ("module_id") REFERENCES "public"."modules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revenus_auteurs_modules" ADD CONSTRAINT "revenus_auteurs_modules_module_id_modules_id_fk" FOREIGN KEY ("module_id") REFERENCES "public"."modules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revenus_auteurs_modules" ADD CONSTRAINT "revenus_auteurs_modules_commande_id_commandes_modules_id_fk" FOREIGN KEY ("commande_id") REFERENCES "public"."commandes_modules"("id") ON DELETE no action ON UPDATE no action;