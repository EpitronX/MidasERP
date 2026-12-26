ALTER TABLE "abonnements_modules" ADD COLUMN "stripe_subscription_id" text;--> statement-breakpoint
ALTER TABLE "commandes_modules" ADD COLUMN "stripe_subscription_id" text;