CREATE TABLE "tarifs_billets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evenement_id" uuid NOT NULL,
	"libelle" text NOT NULL,
	"prix" numeric NOT NULL,
	"quota" integer,
	"actif" boolean DEFAULT true NOT NULL,
	"ordre" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "tarif_id" uuid;--> statement-breakpoint
ALTER TABLE "tarifs_billets" ADD CONSTRAINT "tarifs_billets_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tarifs_billets_evenement_actif_idx" ON "tarifs_billets" USING btree ("evenement_id","actif");--> statement-breakpoint
ALTER TABLE "billets" ADD CONSTRAINT "billets_tarif_id_tarifs_billets_id_fk" FOREIGN KEY ("tarif_id") REFERENCES "public"."tarifs_billets"("id") ON DELETE set null ON UPDATE no action;