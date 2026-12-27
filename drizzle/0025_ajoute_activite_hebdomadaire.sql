CREATE TABLE "activite_hebdomadaire" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"deploiement_id" uuid,
	"semaine" date NOT NULL,
	"nb_enregistrements_crees" integer NOT NULL,
	"score" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "activite_hebdomadaire_client_id_semaine_unique" UNIQUE("client_id","semaine")
);
--> statement-breakpoint
ALTER TABLE "activite_hebdomadaire" ADD CONSTRAINT "activite_hebdomadaire_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activite_hebdomadaire" ADD CONSTRAINT "activite_hebdomadaire_deploiement_id_deploiements_id_fk" FOREIGN KEY ("deploiement_id") REFERENCES "public"."deploiements"("id") ON DELETE no action ON UPDATE no action;