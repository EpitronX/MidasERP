import { execSync } from "node:child_process";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { utilisateurs } from "../src/db/schema-metier";
import { hasherMotDePasse } from "../src/lib/auth";
import { ADMIN_EMAIL, ADMIN_MOT_DE_PASSE } from "./fixtures";

// Exécuté une fois avant toute la suite Playwright : applique les
// migrations Drizzle sur la base de test (DATABASE_URL), puis crée (ou
// réinitialise) le compte administrateur de test. Idempotent : peut être
// relancé sans risque sur une base déjà migrée/seedée.

async function preExecuterAlterTypes(connectionString: string) {
  console.log("[e2e-setup] Pré-exécution des ALTER TYPE problématiques (autocommit)...");
  const client = postgres(connectionString, {
    max: 1,
    idle_timeout: 5,
    connect_timeout: 10,
  });

  const alterTypes: Array<{ label: string; sql: string }> = [
    {
      label: "0011 role + pilotage",
      sql: "ALTER TYPE \"public\".\"role\" ADD VALUE IF NOT EXISTS 'pilotage'",
    },
    {
      label: "0013 role + editeur",
      sql: "ALTER TYPE \"public\".\"role\" ADD VALUE IF NOT EXISTS 'editeur'",
    },
    {
      label: "0024 type_document + devis",
      sql: "ALTER TYPE \"public\".\"type_document\" ADD VALUE IF NOT EXISTS 'devis' BEFORE 'releve_bancaire'",
    },
    {
      label: "0037 profil_organisation + pme",
      sql: "ALTER TYPE \"public\".\"profil_organisation\" ADD VALUE IF NOT EXISTS 'pme'",
    },
    {
      label: "0037 profil_organisation + tiers_lieu",
      sql: "ALTER TYPE \"public\".\"profil_organisation\" ADD VALUE IF NOT EXISTS 'tiers_lieu'",
    },
    {
      label: "0037 profil_organisation + auto_entrepreneur",
      sql: "ALTER TYPE \"public\".\"profil_organisation\" ADD VALUE IF NOT EXISTS 'auto_entrepreneur'",
    },
    {
      label: "0037 profil_organisation + comedy_clubs",
      sql: "ALTER TYPE \"public\".\"profil_organisation\" ADD VALUE IF NOT EXISTS 'comedy_clubs'",
    },
  ];

  try {
    for (const { label, sql } of alterTypes) {
      try {
        await client.unsafe(sql);
        console.log(`[e2e-setup] OK: ${label}`);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        // Valeur déjà existante ou type absent : on ignore pour ne pas bloquer la migration.
        console.warn(`[e2e-setup] IGNORÉ: ${label} (${message})`);
      }
    }
  } finally {
    await client.end({ timeout: 5 }).catch(() => {});
  }

  console.log("[e2e-setup] Pré-exécution des ALTER TYPE terminée.");
}

export default async function globalSetup() {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL doit être défini pour lancer les tests Playwright (base de test dédiée, jamais la base de production).",
    );
  }
  if (!process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET doit être défini pour lancer les tests Playwright.");
  }

  // Attendre que la base soit vraiment prête pour les migrations DDL.
  // pg_isready (health check CI) ne garantit pas que la base accepte les DDL.
  // On teste une connexion réelle + simple query avant de lancer drizzle-kit.
  const connectionString = process.env.DATABASE_URL;
  let dbReady = false;
  for (let i = 0; i < 60; i++) {
    const testClient = postgres(connectionString, { max: 1, idle_timeout: 5, connect_timeout: 10 });
    try {
      await testClient`SELECT 1`;
      await testClient.end({ timeout: 5 });
      dbReady = true;
      break;
    } catch (err) {
      await testClient.end({ timeout: 5 }).catch(() => {});
      if (i === 59) {
        throw new Error(`Base de données non prête après 60 tentatives (dernière erreur: ${err instanceof Error ? err.message : String(err)})`);
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  if (!dbReady) throw new Error("Base de données non prête (inattendu)");

  // Pré-exécuter les ALTER TYPE problématiques en autocommit avant drizzle-kit migrate.
  // Certaines migrations ajoutent des valeurs d'enum puis les utilisent dans la même
  // transaction : sur PG, ADD VALUE doit être committé hors transaction.
  await preExecuterAlterTypes(connectionString);

  // Appliquer les migrations (idempotent).
  try {
    execSync("npx drizzle-kit migrate", { stdio: "inherit" });
  } catch (err) {
    throw new Error(`Échec migration drizzle-kit: ${err instanceof Error ? err.message : String(err)}`);
  }

  const motDePasseHash = hasherMotDePasse(ADMIN_MOT_DE_PASSE);
  const [existant] = await db
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(eq(utilisateurs.email, ADMIN_EMAIL))
    .limit(1);

  if (existant) {
    await db
      .update(utilisateurs)
      .set({ motDePasseHash, role: "administrateur", actif: true })
      .where(eq(utilisateurs.id, existant.id));
  } else {
    await db.insert(utilisateurs).values({
      nom: "Administrateur E2E",
      email: ADMIN_EMAIL,
      motDePasseHash,
      role: "administrateur",
    });
  }
}
