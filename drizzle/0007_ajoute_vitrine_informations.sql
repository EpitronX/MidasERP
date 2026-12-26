CREATE TABLE "vitrine_informations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"texte" text DEFAULT '' NOT NULL,
	"adresse" text,
	"email" text,
	"telephone" text,
	"horaires" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
