import { and, eq } from "drizzle-orm";
import { hasherMotDePasse } from "../lib/auth";
import {
  construireJeuDemo,
  genererMotDePasseDemo,
  MOT_DE_PASSE_DEMO_DEFAUT,
  motDePasseDemoValide,
  PROFILS_DEMO,
  verifierAutorisationSeedDemo,
} from "../lib/donnees-demo";
import { db } from "./index";
import {
  adherents,
  artistes,
  billets,
  contacts,
  cotisations,
  evenements,
  lieux,
  mouvements,
  paiements,
  utilisateurs,
} from "./schema-metier";

// Jeu de demonstration (Phase 1, P1.9) : cree un compte par role
// applicatif (administrateur, gestionnaire, mc, artiste, pilotage) et
// quelques donnees representatives (lieu, artiste, evenement, contact,
// billet, adherent, cotisation, paiement, mouvement). Rejouable sans
// doublon : les comptes existants sont mis a jour, les donnees deja
// presentes sont conservees.
// En production : refuse sauf DEMO_AUTORISER_PRODUCTION=true explicite.
// Hors production : autorise, utilise DEMO_MOT_DE_PASSE ou genere un mot de passe fort aleatoire (affiche une fois).
//
// Usage : npm run db:seed-demo
//         DEMO_MOT_DE_PASSE=... npm run db:seed-demo

async function seedDemo() {
  const autorisation = verifierAutorisationSeedDemo(process.env);
  if (!autorisation.autorise) {
    console.error(autorisation.raison);
    process.exit(1);
  }

  // Determiner le mot de passe : variable d'env, ou deterministe en demo locale,
  // ou aleatoire uniquement en production explicitement autorisee (jamais de defaut predictable en prod).
  const motDePasseFourni = process.env.DEMO_MOT_DE_PASSE?.trim();
  const prodAutorisee = process.env.NODE_ENV === "production" && process.env.DEMO_AUTORISER_PRODUCTION === "true";
  let motDePasse;
  let motDePasseGenere = false;
  let motDePasseDeterministe = false;
  if (motDePasseFourni) {
    motDePasse = motDePasseFourni;
  } else if (prodAutorisee) {
    motDePasse = genererMotDePasseDemo();
    motDePasseGenere = true;
  } else {
    motDePasse = MOT_DE_PASSE_DEMO_DEFAUT;
    motDePasseDeterministe = true;
  }

  if (!motDePasseDemoValide(motDePasse)) {
    console.error("DEMO_MOT_DE_PASSE doit contenir au moins 12 caracteres.");
    process.exit(1);
  }

  const jeu = construireJeuDemo(new Date());

  // 1. Comptes de demonstration, un par role (hors editeur).
  const idParRole: Record<string, string> = {};
  for (const profil of PROFILS_DEMO) {
    const motDePasseHash = hasherMotDePasse(motDePasse);
    const [existant] = await db
      .select({ id: utilisateurs.id })
      .from(utilisateurs)
      .where(eq(utilisateurs.email, profil.email))
      .limit(1);

    if (existant) {
      await db
        .update(utilisateurs)
        .set({ nom: profil.nom, motDePasseHash, role: profil.role, actif: true })
        .where(eq(utilisateurs.id, existant.id));
      idParRole[profil.role] = existant.id;
      console.log(`Compte ${profil.role} mis a jour (${profil.email}).`);
    } else {
      const [cree] = await db
        .insert(utilisateurs)
        .values({
          nom: profil.nom,
          email: profil.email,
          motDePasseHash,
          role: profil.role,
        })
        .returning({ id: utilisateurs.id });
      idParRole[profil.role] = cree.id;
      console.log(`Compte ${profil.role} cree (${profil.email}).`);
    }
  }

  const adminId = idParRole.administrateur;
  const gestionnaireId = idParRole.gestionnaire;

  // 2. Lieu.
  const [lieuExistant] = await db
    .select({ id: lieux.id })
    .from(lieux)
    .where(eq(lieux.nom, jeu.lieu.nom))
    .limit(1);
  const lieuId =
    lieuExistant?.id ?? (await db.insert(lieux).values(jeu.lieu).returning({ id: lieux.id }))[0].id;
  console.log(`Lieu ${lieuExistant ? "existant" : "cree"} (${jeu.lieu.nom}).`);

  // 3. Artiste, relie au compte de role "artiste".
  const [artisteExistant] = await db
    .select({ id: artistes.id })
    .from(artistes)
    .where(eq(artistes.email, jeu.artiste.email))
    .limit(1);
  const artisteId =
    artisteExistant?.id ??
    (
      await db
        .insert(artistes)
        .values({ ...jeu.artiste, responsableId: gestionnaireId ?? null })
        .returning({ id: artistes.id })
    )[0].id;
  if (idParRole.artiste) {
    await db.update(utilisateurs).set({ artisteId }).where(eq(utilisateurs.id, idParRole.artiste));
  }
  console.log(`Artiste ${artisteExistant ? "existant" : "cree"} (${jeu.artiste.nom}).`);

  // 4. Evenement.
  const [evenementExistant] = await db
    .select({ id: evenements.id })
    .from(evenements)
    .where(eq(evenements.nom, jeu.evenement.nom))
    .limit(1);
  const evenementId =
    evenementExistant?.id ??
    (
      await db
        .insert(evenements)
        .values({
          ...jeu.evenement,
          lieuId,
          responsableId: gestionnaireId ?? null,
        })
        .returning({ id: evenements.id })
    )[0].id;
  console.log(`Evenement ${evenementExistant ? "existant" : "cree"} (${jeu.evenement.nom}).`);

  // 5. Contact adherent et sa cotisation.
  const [contactExistant] = await db
    .select({ id: contacts.id })
    .from(contacts)
    .where(eq(contacts.email, jeu.contact.email))
    .limit(1);
  const contactId =
    contactExistant?.id ??
    (
      await db
        .insert(contacts)
        .values({
          ...jeu.contact,
          dateConsentement: new Date(),
          responsableId: adminId ?? null,
        })
        .returning({ id: contacts.id })
    )[0].id;
  console.log(`Contact ${contactExistant ? "existant" : "cree"} (${jeu.contact.nom}).`);

  const [adherentExistant] = await db
    .select({ id: adherents.id })
    .from(adherents)
    .where(eq(adherents.contactId, contactId))
    .limit(1);
  const adherentId =
    adherentExistant?.id ??
    (
      await db
        .insert(adherents)
        .values({ contactId, ...jeu.adherent })
        .returning({ id: adherents.id })
    )[0].id;
  console.log(`Adherent ${adherentExistant ? "existant" : "cree"}.`);

  const [cotisationExistante] = await db
    .select({ id: cotisations.id })
    .from(cotisations)
    .where(and(eq(cotisations.adherentId, adherentId), eq(cotisations.annee, jeu.cotisation.annee)))
    .limit(1);
  if (!cotisationExistante) {
    await db.insert(cotisations).values({ adherentId, ...jeu.cotisation });
  }
  console.log(
    `Cotisation ${cotisationExistante ? "existante" : "creee"} (${jeu.cotisation.annee}).`,
  );

  // 6. Billet de demonstration.
  const [billetExistant] = await db
    .select({ id: billets.id })
    .from(billets)
    .where(and(eq(billets.evenementId, evenementId), eq(billets.contactId, contactId)))
    .limit(1);
  if (!billetExistant) {
    await db.insert(billets).values({
      evenementId,
      contactId,
      prix: jeu.billet.prix,
      source: jeu.billet.source,
    });
  }
  console.log(`Billet ${billetExistant ? "existant" : "cree"}.`);

  // 7. Paiement artiste et mouvement de tresorerie.
  const [paiementExistant] = await db
    .select({ id: paiements.id })
    .from(paiements)
    .where(
      and(
        eq(paiements.evenementId, evenementId),
        eq(paiements.artisteId, artisteId),
        eq(paiements.role, jeu.paiement.role),
      ),
    )
    .limit(1);
  if (!paiementExistant) {
    await db.insert(paiements).values({
      evenementId,
      artisteId,
      ...jeu.paiement,
    });
  }
  console.log(`Paiement ${paiementExistant ? "existant" : "cree"}.`);

  const [mouvementExistant] = await db
    .select({ id: mouvements.id })
    .from(mouvements)
    .where(eq(mouvements.poste, jeu.mouvement.poste))
    .limit(1);
  if (!mouvementExistant) {
    await db.insert(mouvements).values(jeu.mouvement);
  }
  console.log(`Mouvement ${mouvementExistant ? "existant" : "cree"}.`);

  const infoMdp = motDePasseGenere
    ? `, mot de passe genere (a conserver) : ${motDePasse}`
    : motDePasseDeterministe
      ? `, mot de passe demo : ${motDePasse} (demo locale uniquement ? changez en prod)`
      : "";
  console.log(
    `Seed de demonstration termine : ${PROFILS_DEMO.length} comptes${infoMdp}.`,
  );
  if (motDePasseDeterministe) {
    console.log("Comptes demo : " + PROFILS_DEMO.map((p) => `${p.role}=${p.email}`).join(", "));
  }
}

seedDemo()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
