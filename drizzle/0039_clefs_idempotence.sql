CREATE TABLE "clefs_idempotence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clef" text NOT NULL,
	"methode" text NOT NULL,
	"chemin" text NOT NULL,
	"corps_requete_hash" text NOT NULL,
	"reponse_status" integer,
	"reponse_body" jsonb,
	"utilisee_le" timestamp DEFAULT now() NOT NULL,
	"expire_le" timestamp NOT NULL,
	CONSTRAINT "clefs_idempotence_clef_unique" UNIQUE("clef")
);