CREATE TYPE "public"."champ_personnalise_entite" AS ENUM('contact', 'adherent', 'evenement');--> statement-breakpoint
CREATE TYPE "public"."champ_personnalise_type" AS ENUM('texte', 'nombre', 'date', 'booleen', 'liste');--> statement-breakpoint
CREATE TABLE "champs_personnalises_definitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entite" "champ_personnalise_entite" NOT NULL,
	"cle" text NOT NULL,
	"libelle" text NOT NULL,
	"type" "champ_personnalise_type" NOT NULL,
	"options" jsonb,
	"obligatoire" boolean DEFAULT false NOT NULL,
	"ordre" integer DEFAULT 0 NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "champs_personnalises_definitions_entite_cle_unique" UNIQUE("entite","cle")
);
--> statement-breakpoint
ALTER TABLE "adherents" ADD COLUMN "champs_personnalises" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "champs_personnalises" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "evenements" ADD COLUMN "champs_personnalises" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_adherents_champs_perso" ON "adherents" USING gin ("champs_personnalises");--> statement-breakpoint
CREATE INDEX "idx_contacts_champs_perso" ON "contacts" USING gin ("champs_personnalises");--> statement-breakpoint
CREATE INDEX "idx_evenements_champs_perso" ON "evenements" USING gin ("champs_personnalises");