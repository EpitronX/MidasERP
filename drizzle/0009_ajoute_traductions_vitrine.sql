CREATE TABLE "pages_publiques_traductions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_publique_id" uuid NOT NULL,
	"langue" text NOT NULL,
	"titre" text NOT NULL,
	"contenu" text NOT NULL,
	"traduit_le" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "pages_publiques_traductions_page_publique_id_langue_unique" UNIQUE("page_publique_id","langue")
);
--> statement-breakpoint
CREATE TABLE "vitrine_informations_traductions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vitrine_informations_id" uuid NOT NULL,
	"langue" text NOT NULL,
	"texte" text NOT NULL,
	"horaires" text,
	"traduit_le" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "vitrine_informations_traductions_vitrine_informations_id_langue_unique" UNIQUE("vitrine_informations_id","langue")
);
--> statement-breakpoint
ALTER TABLE "pages_publiques_traductions" ADD CONSTRAINT "pages_publiques_traductions_page_publique_id_pages_publiques_id_fk" FOREIGN KEY ("page_publique_id") REFERENCES "public"."pages_publiques"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vitrine_informations_traductions" ADD CONSTRAINT "vitrine_informations_traductions_vitrine_informations_id_vitrine_informations_id_fk" FOREIGN KEY ("vitrine_informations_id") REFERENCES "public"."vitrine_informations"("id") ON DELETE cascade ON UPDATE no action;