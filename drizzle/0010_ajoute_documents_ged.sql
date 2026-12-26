CREATE TYPE "public"."statut_signature" AS ENUM('non_concerne', 'brouillon', 'envoye_signature', 'signe');--> statement-breakpoint
CREATE TYPE "public"."type_document" AS ENUM('facture', 'attestation', 'contrat', 'convention', 'releve_bancaire', 'correspondance', 'justificatif', 'autre');--> statement-breakpoint
CREATE TABLE "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"nom_original" text NOT NULL,
	"type_document" "type_document" NOT NULL,
	"evenement_id" uuid,
	"artiste_id" uuid,
	"date_document" date,
	"description" text,
	"chemin_fichier" text NOT NULL,
	"type_mime" text NOT NULL,
	"taille_octets" integer NOT NULL,
	"statut_signature" "statut_signature" DEFAULT 'non_concerne' NOT NULL,
	"signature_prestataire_id" text,
	"signature_fichier_url" text,
	"cree_par_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"mis_a_jour_le" timestamp DEFAULT now() NOT NULL,
	"retire_le" timestamp,
	"retire_par_id" uuid
);
--> statement-breakpoint
ALTER TABLE "mouvements" ADD COLUMN "document_id" uuid;--> statement-breakpoint
ALTER TABLE "paiements" ADD COLUMN "document_id" uuid;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_evenement_id_evenements_id_fk" FOREIGN KEY ("evenement_id") REFERENCES "public"."evenements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_artiste_id_artistes_id_fk" FOREIGN KEY ("artiste_id") REFERENCES "public"."artistes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_cree_par_id_utilisateurs_id_fk" FOREIGN KEY ("cree_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_retire_par_id_utilisateurs_id_fk" FOREIGN KEY ("retire_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mouvements" ADD CONSTRAINT "mouvements_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE no action ON UPDATE no action;