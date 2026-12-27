CREATE TABLE "nouveautes_vues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"utilisateur_id" uuid NOT NULL,
	"derniere_version_vue" text NOT NULL,
	"vu_le" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "nouveautes_vues_utilisateur_id_unique" UNIQUE("utilisateur_id")
);
--> statement-breakpoint
ALTER TABLE "nouveautes_vues" ADD CONSTRAINT "nouveautes_vues_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;