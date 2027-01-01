import { execSync } from "node:child_process";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { utilisateurs } from "../src/db/schema-metier";
import { hasherMotDePasse } from "../src/lib/auth";
import { ADMIN_EMAIL, ADMIN_MOT_DE_PASSE } from "./fixtures";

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

  // Attendre que la base soit prête (GitHub Actions : le service postgres peut
  // passer le health check sans être tout à fait prêt pour les connexions).
  for (let i = 0; i < 30; i++) {
    try {
      execSync("npx drizzle-kit migrate", { stdio: "inherit" });
      break;
    } catch {
      if (i === 29) throw new Error("Base de données non prête après 30 tentatives");
      await new Promise((r) => setTimeout(r, 1000));
    }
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
