ALTER TABLE "deploiements" ADD COLUMN "sous_domaine" text NOT NULL;--> statement-breakpoint
ALTER TABLE "deploiements" ADD CONSTRAINT "deploiements_sous_domaine_unique" UNIQUE("sous_domaine");