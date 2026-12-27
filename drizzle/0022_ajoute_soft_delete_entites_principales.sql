ALTER TYPE "public"."statut_signature" ADD VALUE 'en_attente_envoi' BEFORE 'envoye_signature';--> statement-breakpoint
ALTER TABLE "adherents" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "adherents" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "artistes" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "artistes" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "budget" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "budget" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "cotisations" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "cotisations" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "evenements" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "evenements" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "financements" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "financements" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "lieux" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "lieux" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "materiel" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "materiel" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "paiements" ADD COLUMN "supprime_le" timestamp;--> statement-breakpoint
ALTER TABLE "paiements" ADD COLUMN "supprime_par_id" uuid;--> statement-breakpoint
ALTER TABLE "adherents" ADD CONSTRAINT "adherents_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "artistes" ADD CONSTRAINT "artistes_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billets" ADD CONSTRAINT "billets_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget" ADD CONSTRAINT "budget_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cotisations" ADD CONSTRAINT "cotisations_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "echeances" ADD CONSTRAINT "echeances_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evenements" ADD CONSTRAINT "evenements_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financements" ADD CONSTRAINT "financements_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lieux" ADD CONSTRAINT "lieux_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materiel" ADD CONSTRAINT "materiel_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mouvements" ADD CONSTRAINT "mouvements_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_supprime_par_id_utilisateurs_id_fk" FOREIGN KEY ("supprime_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;