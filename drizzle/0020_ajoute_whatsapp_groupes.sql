CREATE TABLE "whatsapp_groupes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" text NOT NULL,
	"groupe_id" text,
	"actif" boolean DEFAULT true NOT NULL,
	"notifie_paiement_sans_facture" boolean DEFAULT true NOT NULL,
	"notifie_ticket_support_ouvert" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
