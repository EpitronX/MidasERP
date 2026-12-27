ALTER TYPE "public"."type_document" ADD VALUE 'devis' BEFORE 'releve_bancaire';--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "siret" text;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "adresse" text;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "tva_intracommunautaire" text;