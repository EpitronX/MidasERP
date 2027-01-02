import { eq } from "drizzle-orm";
import { db } from "./index";
import { paliersTarifs, comptesBrevo } from "./schema";

// Grille tarifaire : 5 segments × 4 paliers (découverte, essentiel, pro, custom)
// Segments : association, pme, tiers_lieu, auto_entrepreneur, comedy_clubs
// Valeurs pour tiers_lieu, auto_entrepreneur, comedy_clubs : réplique de la grille "association" par défaut
// ⚠️ À VALIDER OPÉRATEUR : ces valeurs sont provisoires
export const GRILLE_PALIERS = [
  // Association (existantes)
  { palier: "essentiel" as const, typeStructure: "association" as const, prixMensuel: "29", prixAnnuel: "290", plafondTicketsSavParMois: 5 },
  { palier: "pro" as const, typeStructure: "association" as const, prixMensuel: "39", prixAnnuel: "390", plafondTicketsSavParMois: 15 },
  { palier: "custom" as const, typeStructure: "association" as const, prixMensuel: null, prixAnnuel: null, plafondTicketsSavParMois: null },
  { palier: "decouverte" as const, typeStructure: "association" as const, prixMensuel: "0", prixAnnuel: "0", plafondTicketsSavParMois: 1 },

  // PME (existantes)
  { palier: "essentiel" as const, typeStructure: "pme" as const, prixMensuel: "49", prixAnnuel: "490", plafondTicketsSavParMois: 10 },
  { palier: "pro" as const, typeStructure: "pme" as const, prixMensuel: "65", prixAnnuel: "650", plafondTicketsSavParMois: 25 },
  { palier: "custom" as const, typeStructure: "pme" as const, prixMensuel: null, prixAnnuel: null, plafondTicketsSavParMois: null },
  { palier: "decouverte" as const, typeStructure: "pme" as const, prixMensuel: "0", prixAnnuel: "0", plafondTicketsSavParMois: 2 },

  // Tiers-lieu (NOUVEAU — réplique association, À VALIDER OPÉRATEUR)
  { palier: "essentiel" as const, typeStructure: "tiers_lieu" as const, prixMensuel: "29", prixAnnuel: "290", plafondTicketsSavParMois: 5 },
  { palier: "pro" as const, typeStructure: "tiers_lieu" as const, prixMensuel: "39", prixAnnuel: "390", plafondTicketsSavParMois: 15 },
  { palier: "custom" as const, typeStructure: "tiers_lieu" as const, prixMensuel: null, prixAnnuel: null, plafondTicketsSavParMois: null },
  { palier: "decouverte" as const, typeStructure: "tiers_lieu" as const, prixMensuel: "0", prixAnnuel: "0", plafondTicketsSavParMois: 1 },

  // Auto-entrepreneur (NOUVEAU — réplique association, À VALIDER OPÉRATEUR)
  { palier: "essentiel" as const, typeStructure: "auto_entrepreneur" as const, prixMensuel: "29", prixAnnuel: "290", plafondTicketsSavParMois: 5 },
  { palier: "pro" as const, typeStructure: "auto_entrepreneur" as const, prixMensuel: "39", prixAnnuel: "390", plafondTicketsSavParMois: 15 },
  { palier: "custom" as const, typeStructure: "auto_entrepreneur" as const, prixMensuel: null, prixAnnuel: null, plafondTicketsSavParMois: null },
  { palier: "decouverte" as const, typeStructure: "auto_entrepreneur" as const, prixMensuel: "0", prixAnnuel: "0", plafondTicketsSavParMois: 1 },

  // Comedy clubs (NOUVEAU — réplique association, À VALIDER OPÉRATEUR)
  { palier: "essentiel" as const, typeStructure: "comedy_clubs" as const, prixMensuel: "29", prixAnnuel: "290", plafondTicketsSavParMois: 5 },
  { palier: "pro" as const, typeStructure: "comedy_clubs" as const, prixMensuel: "39", prixAnnuel: "390", plafondTicketsSavParMois: 15 },
  { palier: "custom" as const, typeStructure: "comedy_clubs" as const, prixMensuel: null, prixAnnuel: null, plafondTicketsSavParMois: null },
  { palier: "decouverte" as const, typeStructure: "comedy_clubs" as const, prixMensuel: "0", prixAnnuel: "0", plafondTicketsSavParMois: 1 },
] as const;

export const COMPTE_BREVO_ESSENTIEL_NOM = "Mutualisé Essentiel (Brevo gratuit)";
export const COMPTE_BREVO_ESSENTIEL_PLAFOND = 300;

export const PLAFOND_ENVOIS_ESSENTIEL = 20;
export const PLAFOND_CONTACTS_ESSENTIEL = 150;

export function construirePayloadCompteBrevoEssentiel() { return { nom: COMPTE_BREVO_ESSENTIEL_NOM, plafondEnvoisParJour: COMPTE_BREVO_ESSENTIEL_PLAFOND }; }
export function construirePayloadMiseAJourEssentiel(compteBrevoId: string) { return { compteBrevoId, plafondEnvoisEmailParJour: PLAFOND_ENVOIS_ESSENTIEL, plafondContactsEmail: PLAFOND_CONTACTS_ESSENTIEL }; }
export function filtrerPaliersManquants(
  paliersExistants: Array<{ palier: string; typeStructure: string }>,
  grille: readonly (typeof GRILLE_PALIERS)[number][],
) { const existants = new Set(paliersExistants.map((p) => p.palier + "|" + p.typeStructure)); return grille.filter((p) => !existants.has(p.palier + "|" + p.typeStructure)); }
async function seed() {
  const paliersExistants = await db.select({ palier: paliersTarifs.palier, typeStructure: paliersTarifs.typeStructure }).from(paliersTarifs);
  const paliersAInserer = filtrerPaliersManquants(paliersExistants, GRILLE_PALIERS);
  if (paliersAInserer.length > 0) {
    await db.insert(paliersTarifs).values(paliersAInserer);
    console.log(paliersAInserer.length + " paliers tarifaires insérés (" + (GRILLE_PALIERS.length - paliersAInserer.length) + " déjà présents).");
  } else {
    console.log("Tous les " + GRILLE_PALIERS.length + " paliers tarifaires sont déjà présents.");
  }
  const [compteExistant] = await db.select().from(comptesBrevo).where(eq(comptesBrevo.nom, COMPTE_BREVO_ESSENTIEL_NOM)).limit(1);
  let compteBrevoId: string;
  if (compteExistant) {
    compteBrevoId = compteExistant.id;
    console.log('Compte Brevo "' + COMPTE_BREVO_ESSENTIEL_NOM + '" déjà existant (' + compteBrevoId + "), réutilisé.");
  } else {
    const [nouveauCompte] = await db.insert(comptesBrevo).values(construirePayloadCompteBrevoEssentiel()).returning();
    compteBrevoId = nouveauCompte.id;
    console.log('Compte Brevo "' + nouveauCompte.nom + '" créé (' + compteBrevoId + ").");
  }
  await db.update(paliersTarifs).set(construirePayloadMiseAJourEssentiel(compteBrevoId)).where(eq(paliersTarifs.palier, "essentiel"));
  console.log("Paliers Essentiel liés au compte Brevo mutualisé (" + PLAFOND_ENVOIS_ESSENTIEL + "/jour, " + PLAFOND_CONTACTS_ESSENTIEL + " contacts max par client).");
}
if (import.meta.main && !process.env.VITEST) { seed().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); }); }