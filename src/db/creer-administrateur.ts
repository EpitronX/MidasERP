import { eq } from "drizzle-orm";
import { db } from "./index";
import { utilisateurs } from "./schema-metier";
import { hasherMotDePasse } from "../lib/auth";

// Script de bootstrap : crée (ou met à jour le mot de passe d'un) compte
// administrateur. Nécessaire car l'application n'expose volontairement
// aucune inscription publique (D16 : accès réservé, géré par l'éditeur).
//
// Usage : ADMIN_EMAIL=... ADMIN_MOT_DE_PASSE=... ADMIN_NOM=... npm run db:creer-admin

async function creerAdministrateur() {
  const email = process.env.ADMIN_EMAIL;
  const motDePasse = process.env.ADMIN_MOT_DE_PASSE;
  const nom = process.env.ADMIN_NOM ?? "Administrateur";

  if (!email || !motDePasse) {
    console.error(
      "ADMIN_EMAIL et ADMIN_MOT_DE_PASSE sont requis (ADMIN_NOM optionnel).",
    );
    process.exit(1);
  }

  if (motDePasse.length < 12) {
    console.error(
      "ADMIN_MOT_DE_PASSE doit contenir au moins 12 caractères.",
    );
    process.exit(1);
  }

  const motDePasseHash = hasherMotDePasse(motDePasse);

  const [existant] = await db
    .select({ id: utilisateurs.id })
    .from(utilisateurs)
    .where(eq(utilisateurs.email, email))
    .limit(1);

  if (existant) {
    await db
      .update(utilisateurs)
      .set({ motDePasseHash, nom, role: "administrateur", actif: true })
      .where(eq(utilisateurs.id, existant.id));
    console.log(`Mot de passe mis à jour pour ${email}.`);
    return;
  }

  await db.insert(utilisateurs).values({
    nom,
    email,
    motDePasseHash,
    role: "administrateur",
  });
  console.log(`Administrateur ${email} créé.`);
}

creerAdministrateur()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
