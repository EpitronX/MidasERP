import { eq } from "drizzle-orm";
import { db } from "./index";
import { contributeursCommunaute } from "./schema";

// Script de bootstrap : passe un compte contributeur existant en modérateur
// de l'espace communautaire. Comme pour npm run db:creer-admin, aucune
// interface n'expose cette promotion : le compte doit déjà exister (créé
// via /communaute/inscription), on ne fait ici que changer son rôle.
//
// Usage : MODERATEUR_EMAIL=... npm run db:promouvoir-moderateur-communaute

async function promouvoirModerateur() {
  const email = process.env.MODERATEUR_EMAIL;

  if (!email) {
    console.error("MODERATEUR_EMAIL est requis.");
    process.exit(1);
  }

  const [existant] = await db
    .select({ id: contributeursCommunaute.id })
    .from(contributeursCommunaute)
    .where(eq(contributeursCommunaute.email, email))
    .limit(1);

  if (!existant) {
    console.error(
      `Aucun compte contributeur avec l'email ${email}. Créez-le d'abord via /communaute/inscription.`,
    );
    process.exit(1);
  }

  await db
    .update(contributeursCommunaute)
    .set({ role: "moderateur" })
    .where(eq(contributeursCommunaute.id, existant.id));
  console.log(`${email} est maintenant modérateur de l'espace communautaire.`);
}

promouvoirModerateur()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
