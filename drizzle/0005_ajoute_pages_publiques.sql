CREATE TABLE "pages_publiques" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titre" text NOT NULL,
	"date" date,
	"contenu" text NOT NULL,
	"photo_urls" text,
	"publie" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
