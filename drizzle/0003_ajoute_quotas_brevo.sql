CREATE TABLE "brevo_usage_client" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"jour" date NOT NULL,
	"nombre_envoye" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "brevo_usage_client_client_id_jour_unique" UNIQUE("client_id","jour")
);
--> statement-breakpoint
CREATE TABLE "brevo_usage_compte" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"compte_brevo_id" uuid NOT NULL,
	"jour" date NOT NULL,
	"nombre_envoye" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "brevo_usage_compte_compte_brevo_id_jour_unique" UNIQUE("compte_brevo_id","jour")
);
--> statement-breakpoint
CREATE TABLE "comptes_brevo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"plafond_envois_par_jour" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "paliers_tarifs" ADD COLUMN "compte_brevo_id" uuid;--> statement-breakpoint
ALTER TABLE "brevo_usage_client" ADD CONSTRAINT "brevo_usage_client_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brevo_usage_compte" ADD CONSTRAINT "brevo_usage_compte_compte_brevo_id_comptes_brevo_id_fk" FOREIGN KEY ("compte_brevo_id") REFERENCES "public"."comptes_brevo"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paliers_tarifs" ADD CONSTRAINT "paliers_tarifs_compte_brevo_id_comptes_brevo_id_fk" FOREIGN KEY ("compte_brevo_id") REFERENCES "public"."comptes_brevo"("id") ON DELETE no action ON UPDATE no action;