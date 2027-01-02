-- Migration 0032 — alignement schéma TS (T-025, GO COORD1 du 2026-12-30).
--
-- Générée par `npm run db:generate -- --name ajoute_previsionnel_billetterie_anti_surreservation`
-- puis reprise à la main pour être **idempotent** : entre le 2026-12-27 23:50
-- (commit 694b881) et le 2026-12-29 19:31 (merge 2ddb2b1), le contenu de cette
-- migration était journalisé sous le tag `0022_ajoute_previsionnel_billetterie_anti_surreservation`
-- et a donc été appliqué sur certaines bases. Sans cette tolérance, `npm run db:migrate`
-- échoue sur ces bases (objet déjà existant) et bloque le démarrage du conteneur.
-- Migration strictement additive : rien n'est supprimé, aucune donnée n'est
-- effacée, aucun type existant ni valeur par défaut n'est modifié.

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'profil_organisation' AND n.nspname = 'public'
  ) THEN
    CREATE TYPE "public"."profil_organisation" AS ENUM('auto_entrepreneur', 'association', 'pme');
  END IF;
END $$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "parametres_financiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profil_organisation" "profil_organisation" DEFAULT 'association' NOT NULL,
	"taux_reserve_urssaf" numeric,
	"taux_reserve_tva" numeric,
	"mis_a_jour_le" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Bases de la fenêtre 27/12–29/12 : la table existe déjà avec l'ancien nom
-- de colonne `updated_at` — on complète sans écraser.
ALTER TABLE "parametres_financiers" ADD COLUMN IF NOT EXISTS "mis_a_jour_le" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN IF NOT EXISTS "statut" text DEFAULT 'confirme' NOT NULL;--> statement-breakpoint
ALTER TABLE "billets" ADD COLUMN IF NOT EXISTS "rang_liste_attente" integer;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN IF NOT EXISTS "sens" text DEFAULT 'sortie' NOT NULL;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN IF NOT EXISTS "recurrence" text;--> statement-breakpoint
ALTER TABLE "echeances" ADD COLUMN IF NOT EXISTS "actif" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "evenements" ADD COLUMN IF NOT EXISTS "capacite" integer;
