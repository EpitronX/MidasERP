import postgres from "postgres";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { utilisateurs } from "../src/db/schema-metier";
import { hasherMotDePasse } from "../src/lib/auth";
import { ADMIN_EMAIL, ADMIN_MOT_DE_PASSE } from "./fixtures";
import { appliquerMigrationsAutocommit } from "../scripts/appliquer-migrations-autocommit";

// Exécuté une fois avant toute la suite Playwright : applique les
// migrations Drizzle sur la base de test (DATABASE_URL), puis crée (ou
// réinitialise) le compte administrateur de test. Idempotent : peut être
// relancé sans risque sur une base déjà migrée/seedée.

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
  // On teste une connexion réelle + simple query avant de lancer les migrations.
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
        throw new Error(
          `Base de données non prête après 60 tentatives (dernière erreur: ${err instanceof Error ? err.message : String(err)})`,
        );
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  if (!dbReady) throw new Error("Base de données non prête (inattendu)");

  // Le pré-run ALTER TYPE (ancien contournement drizzle-kit transactionnel) est supprimé :
  // appliquerMigrationsAutocommit exécute chaque statement en autocommit, ce qui rend ce
  // contournement inutile. Trace: choix "suppression" (types inexistants sur base vierge = no-op).
  console.log("[e2e-setup] Pré-run ALTER TYPE supprimé (migrations exécutées en autocommit).");

  // Appliquer les migrations (idempotent) en autocommit.
  await appliquerMigrationsAutocommit({ databaseUrl: process.env.DATABASE_URL });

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
