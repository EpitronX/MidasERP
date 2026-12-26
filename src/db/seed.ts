import { eq } from "drizzle-orm";
import { db } from "./index";
import { paliersTarifs, comptesBrevo } from "./schema";

// Grille tarifaire D21/D22 : association vs PME, mensuel vs annuel (10 mois facturés sur 12).
// plafondTicketsSavParMois : plafond de maintenance SAV inclus (au-delà,
// facturé en régie, cf. src/lib/sav-quota.ts) — Custom non renseigné ici
// (null = forfait négocié individuellement, abonnements.plafond_tickets_sav_negocie).
const grille = [
  { palier: "essentiel" as const, typeStructure: "association" as const, prixMensuel: "29", prixAnnuel: "290", plafondTicketsSavParMois: 2 },
  { palier: "pro" as const, typeStructure: "association" as const, prixMensuel: "39", prixAnnuel: "390", plafondTicketsSavParMois: 5 },
  { palier: "essentiel" as const, typeStructure: "pme" as const, prixMensuel: "49", prixAnnuel: "490", plafondTicketsSavParMois: 2 },
  { palier: "pro" as const, typeStructure: "pme" as const, prixMensuel: "65", prixAnnuel: "650", plafondTicketsSavParMois: 5 },
  { palier: "custom" as const, typeStructure: "association" as const, prixMensuel: null, prixAnnuel: null },
  { palier: "custom" as const, typeStructure: "pme" as const, prixMensuel: null, prixAnnuel: null },
  { palier: "decouverte" as const, typeStructure: "association" as const, prixMensuel: "0", prixAnnuel: "0", plafondTicketsSavParMois: 0 },
  { palier: "decouverte" as const, typeStructure: "pme" as const, prixMensuel: "0", prixAnnuel: "0", plafondTicketsSavParMois: 0 },
];

// Compte Brevo mutualisé du palier Essentiel : offre gratuite Brevo,
// 300 e-mails/jour (brevo.com/en/features/email-api), partagés entre tous
// les clients Essentiel. Plafond par client décidé : 20/jour.
const COMPTE_BREVO_ESSENTIEL = {
  nom: "Mutualisé Essentiel (Brevo gratuit)",
  plafondEnvoisParJour: 300,
};
const PLAFOND_ENVOIS_ESSENTIEL = 20;
// Taille maximale de l'annuaire (contacts avec e-mail) pour un client Essentiel.
const PLAFOND_CONTACTS_ESSENTIEL = 150;

async function seed() {
  await db.insert(paliersTarifs).values(grille);
  console.log(`${grille.length} paliers tarifaires insérés.`);

  const [compte] = await db
    .insert(comptesBrevo)
    .values(COMPTE_BREVO_ESSENTIEL)
    .returning();
  console.log(`Compte Brevo "${compte.nom}" créé (${compte.id}).`);

  await db
    .update(paliersTarifs)
    .set({
      compteBrevoId: compte.id,
      plafondEnvoisEmailParJour: PLAFOND_ENVOIS_ESSENTIEL,
      plafondContactsEmail: PLAFOND_CONTACTS_ESSENTIEL,
    })
    .where(eq(paliersTarifs.palier, "essentiel"));
  console.log(
    `Paliers Essentiel liés au compte Brevo mutualisé (${PLAFOND_ENVOIS_ESSENTIEL}/jour, ${PLAFOND_CONTACTS_ESSENTIEL} contacts max par client).`,
  );
}

seed()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
