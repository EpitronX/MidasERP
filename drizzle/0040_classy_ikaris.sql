CREATE TABLE "webhooks_stripe_traites" (
	"event_id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"traite_le" timestamp DEFAULT now() NOT NULL,
	"payload" jsonb
);
