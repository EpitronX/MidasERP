ALTER TABLE "modules_versions" ADD COLUMN "capacites_demandees" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "modules_versions" ADD COLUMN "capacites_approuvees" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "modules_versions" ADD COLUMN "wasm_chemin" text;--> statement-breakpoint
ALTER TABLE "modules_versions" ADD COLUMN "wasm_hache_sha256" text;