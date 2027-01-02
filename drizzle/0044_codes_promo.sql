CREATE TABLE "codes_promo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"type" text NOT NULL,
	"valeur" numeric NOT NULL,
	"evenement_id" uuid,
	"date_expiration" timestamp,
	"max_utilisations" integer,
	"utilisations" integer DEFAULT 0 NOT NULL,
	"actif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "codes_promo_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "codes_promo" ADD CONSTRAINT "codes_promo_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "codes_promo_evenement_actif_idx" ON "codes_promo" USING btree ("evenement_id","actif");