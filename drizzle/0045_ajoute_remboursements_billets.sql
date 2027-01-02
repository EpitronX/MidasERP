CREATE TABLE "remboursements_billets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"billet_id" uuid,
	"stripe_refund_id" text NOT NULL,
	"montant_centimes" integer NOT NULL,
	"motif" text,
	"remburse_le" timestamp DEFAULT now() NOT NULL,
	"par_utilisateur_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "remboursements_billets_stripe_refund_id_unique" UNIQUE("stripe_refund_id")
);
--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "stripe_session_id" text;--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "stripe_payment_intent_id" text;--> statement-breakpoint
ALTER TABLE "remboursements_billets" ADD CONSTRAINT "remboursements_billets_billet_id_billets_id_fk" FOREIGN KEY ("billet_id") REFERENCES "public"."billets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remboursements_billets" ADD CONSTRAINT "remboursements_billets_par_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("par_utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "remboursements_billets_billet_id_idx" ON "remboursements_billets" USING btree ("billet_id");
