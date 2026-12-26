ALTER TABLE "mouvements" ADD COLUMN "compte_num" text;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "compte_lib" text;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "compte_tresorerie_num" text DEFAULT '512000' NOT NULL;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "compte_tresorerie_lib" text DEFAULT 'Banque' NOT NULL;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "journal_code" text DEFAULT 'BQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "journal_lib" text DEFAULT 'Banque' NOT NULL;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "piece_date" date;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "ecriture_lib" text;