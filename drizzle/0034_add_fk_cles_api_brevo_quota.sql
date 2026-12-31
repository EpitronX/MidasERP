ALTER TABLE "cles_api" ADD COLUMN "brevo_quota_id" uuid;--> statement-breakpoint
ALTER TABLE "cles_api" ADD CONSTRAINT "cles_api_brevo_quota_id_comptes_brevo_id_fk" FOREIGN KEY ("brevo_quota_id") REFERENCES "public"."comptes_brevo"("id") ON DELETE set null ON UPDATE no action;
CREATE INDEX "idx_cles_api_brevo_quota_id" ON "cles_api" ("brevo_quota_id");

