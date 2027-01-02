CREATE TABLE "echeances_repartitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"echeance_id" uuid NOT NULL,
	"payeur_nom" text NOT NULL,
	"payeur_contact_id" uuid,
	"pourcentage" numeric,
	"montant" numeric NOT NULL,
	"document_facture_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evenements_locaux_reference" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"ville" text NOT NULL,
	"date_debut" date NOT NULL,
	"date_fin" date NOT NULL,
	"source" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "liste_attente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evenement_id" uuid NOT NULL,
	"contact_id" uuid,
	"nom" text NOT NULL,
	"email" text,
	"telephone" text,
	"jeton" text NOT NULL,
	"notifie_le" timestamp,
	"expire_le" timestamp,
	"place_attribuee_le" timestamp,
	"billet_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "liste_attente_jeton_unique" UNIQUE("jeton")
);
--> statement-breakpoint
CREATE TABLE "tampons_organisation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cachet_chemin_fichier" text,
	"cachet_ajoute_le" timestamp,
	"signature_chemin_fichier" text,
	"signature_ajoutee_le" timestamp,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "annule_le" timestamp;--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN "annule_par_id" uuid;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "tamponne_le" timestamp;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "tamponne_par_id" uuid;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "document_origine_id" uuid;--> statement-breakpoint
ALTER TABLE "evenements" ADD COLUMN "heure_debut" text;--> statement-breakpoint
ALTER TABLE "echeances_repartitions" ADD CONSTRAINT "echeances_repartitions_echeance_id_echeances_id_fk" FOREIGN KEY ("echeance_id") REFERENCES "public"."echeances"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "echeances_repartitions" ADD CONSTRAINT "echeances_repartitions_payeur_contact_id_contacts_id_fk" FOREIGN KEY ("payeur_contact_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "echeances_repartitions" ADD CONSTRAINT "echeances_repartitions_document_facture_id_documents_id_fk" FOREIGN KEY ("document_facture_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "liste_attente" ADD CONSTRAINT "liste_attente_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "liste_attente" ADD CONSTRAINT "liste_attente_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "liste_attente" ADD CONSTRAINT "liste_attente_billet_id_billets_id_fk" FOREIGN KEY ("billet_id") REFERENCES "public"."billets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "billets" ADD CONSTRAINT "billets_annule_par_id_utilisateurs_id_fk" FOREIGN KEY ("annule_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_tamponne_par_id_utilisateurs_id_fk" FOREIGN KEY ("tamponne_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_document_origine_id_documents_id_fk" FOREIGN KEY ("document_origine_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;