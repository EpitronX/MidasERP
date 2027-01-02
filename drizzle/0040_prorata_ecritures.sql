CREATE TABLE "ecritures_prorata" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ecriture_mere_id" uuid NOT NULL,
	"reference_mere" text NOT NULL,
	"sous_periode_index" integer NOT NULL,
	"periode_debut" date NOT NULL,
	"periode_fin" date NOT NULL,
	"montant" numeric(15, 2) NOT NULL,
	"mode" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "ecritures_prorata_ecriture_mere_id_sous_periode_index_unique" UNIQUE("ecriture_mere_id","sous_periode_index")
);
--> statement-breakpoint
ALTER TABLE "ecritures_prorata" ADD CONSTRAINT "ecritures_prorata_ecriture_mere_id_ecritures_comptables_id_fk" FOREIGN KEY ("ecriture_mere_id") REFERENCES "public"."ecritures_comptables"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ecritures_prorata_ecriture_mere_id_idx" ON "ecritures_prorata" USING btree ("ecriture_mere_id");