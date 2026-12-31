-- Tables pour la révocation des jetons API publique (T-023)
-- 1. jetons_emis : persiste les jti émis + cle_id + expiration
-- 2. jetons_revokes : liste de révocation partagée (remplace Map mémoire)

CREATE TABLE "jetons_emis" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"jti" text NOT NULL UNIQUE,
	"cle_id" uuid NOT NULL REFERENCES "cles_api"("id") ON DELETE cascade,
	"client_id" uuid NOT NULL REFERENCES "clients"("id") ON DELETE cascade,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX "jetons_emis_cle_id_idx" ON "jetons_emis" USING btree ("cle_id");
CREATE INDEX "jetons_emis_expires_at_idx" ON "jetons_emis" USING btree ("expires_at");

CREATE TABLE "jetons_revokes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"jti" text NOT NULL UNIQUE,
	"cle_id" uuid NOT NULL REFERENCES "cles_api"("id") ON DELETE cascade,
	"revoke_le" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX "jetons_revokes_cle_id_idx" ON "jetons_revokes" USING btree ("cle_id");