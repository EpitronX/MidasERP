CREATE TABLE "abonnements_push" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"utilisateur_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"cle_p256dh" text NOT NULL,
	"cle_auth" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "abonnements_push_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
CREATE TABLE "preferences_notifications" (
	"utilisateur_id" uuid PRIMARY KEY NOT NULL,
	"financier" boolean DEFAULT true NOT NULL,
	"billetterie" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "scanne_le" timestamp;--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "scanne_par" uuid;--> statement-breakpoint
ALTER TABLE "abonnements_push" ADD CONSTRAINT "abonnements_push_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferences_notifications" ADD CONSTRAINT "preferences_notifications_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billets" ADD CONSTRAINT "billets_scanne_par_utilisateurs_id_fk" FOREIGN KEY ("scanne_par") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;