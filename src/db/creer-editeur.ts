import { eq } from "drizzle-orm";
import { db } from "./index";
import { utilisateurs } from "./schema-metier";
import { hasherMotDePasse } from "../lib/auth";

// Script de bootstrap : crée (ou met à jour le mot de passe d'un) compte
// "editeur", réservé à l'équipe MIDAS (consultation du suivi d'erreurs,
// voir /erreurs). Volontairement hors de l'écran Utilisateurs et de son
// API (utilisateurSchema n'accepte pas ce rôle) : un administrateur client
// ne doit jamais pouvoir se l'auto-attribuer depuis l'application.
//
// Usage : EDITEUR_EMAIL=... EDITEUR_MOT_DE_PASSE=... EDITEUR_NOM=... npm run db:creer-editeur

async function creerEditeur() {
  const email = process.env.EDITEUR_EMAIL;
  const motDePasse = process.env.EDITEUR_MOT_DE_PASSE;
  const nom = process.env.EDITEUR_NOM ?? "Éditeur MIDAS";

  if (!email || !motDePasse) {
    console.error(
      "EDITEUR_EMAIL et EDITEUR_MOT_DE_PASSE sont requis (EDITEUR_NOM optionnel).",
    );
    process.exit(1);
  }

  if (motDePasse.length < 12) {
    console.error(
      "EDITEUR_MOT_DE_PASSE doit contenir au moins 12 caractères.",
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
      .set({ motDePasseHash, nom, role: "editeur", actif: true })
      .where(eq(utilisateurs.id, existant.id));
    console.log(`Mot de passe mis à jour pour ${email}.`);
    return;
  }

  await db.insert(utilisateurs).values({
    nom,
    email,
    motDePasseHash,
    role: "editeur",
  });
  console.log(`Compte éditeur ${email} créé.`);
}

creerEditeur()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
