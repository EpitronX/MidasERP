ALTER TABLE "artistes" ADD COLUMN "responsable_id" uuid;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "responsable_id" uuid;--> statement-breakpoint
ALTER TABLE "evenements" ADD COLUMN "responsable_id" uuid;--> statement-breakpoint
ALTER TABLE "artistes" ADD CONSTRAINT "artistes_responsable_id_utilisateurs_id_fk" FOREIGN KEY ("responsable_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_responsable_id_utilisateurs_id_fk" FOREIGN KEY ("responsable_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evenements" ADD CONSTRAINT "evenements_responsable_id_utilisateurs_id_fk" FOREIGN KEY ("responsable_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;