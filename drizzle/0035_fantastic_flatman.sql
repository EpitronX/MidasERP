CREATE TABLE "rate_limit_counters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cle" text NOT NULL,
	"compteur" integer DEFAULT 1 NOT NULL,
	"expire_le" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"mis_a_jour_le" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "rate_limit_counters_cle_unique" UNIQUE("cle")
);
