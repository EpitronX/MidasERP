CREATE INDEX "adherents_date_adhesion_idx" ON "adherents" USING btree ("date_adhesion");--> statement-breakpoint
CREATE INDEX "billets_date_achat_idx" ON "billets" USING btree ("date_achat");--> statement-breakpoint
CREATE INDEX "billets_evenement_id_idx" ON "billets" USING btree ("evenement_id");--> statement-breakpoint
CREATE INDEX "evenements_archive_date_idx" ON "evenements" USING btree ("archive","date");--> statement-breakpoint
CREATE INDEX "mouvements_date_idx" ON "mouvements" USING btree ("date");--> statement-breakpoint
CREATE INDEX "mouvements_rapproche_idx" ON "mouvements" USING btree ("rapproche");--> statement-breakpoint
CREATE INDEX "paiements_date_versement_idx" ON "paiements" USING btree ("date_versement");