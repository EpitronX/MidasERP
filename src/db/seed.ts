import { db } from "./index";
import { paliersTarifs } from "./schema";

// Grille tarifaire D21/D22 : association vs PME, mensuel vs annuel (10 mois facturés sur 12).
const grille = [
  { palier: "essentiel" as const, typeStructure: "association" as const, prixMensuel: "29", prixAnnuel: "290" },
  { palier: "pro" as const, typeStructure: "association" as const, prixMensuel: "39", prixAnnuel: "390" },
  { palier: "essentiel" as const, typeStructure: "pme" as const, prixMensuel: "49", prixAnnuel: "490" },
  { palier: "pro" as const, typeStructure: "pme" as const, prixMensuel: "65", prixAnnuel: "650" },
  { palier: "custom" as const, typeStructure: "association" as const, prixMensuel: null, prixAnnuel: null },
  { palier: "custom" as const, typeStructure: "pme" as const, prixMensuel: null, prixAnnuel: null },
  { palier: "decouverte" as const, typeStructure: "association" as const, prixMensuel: "0", prixAnnuel: "0" },
  { palier: "decouverte" as const, typeStructure: "pme" as const, prixMensuel: "0", prixAnnuel: "0" },
];

async function seed() {
  await db.insert(paliersTarifs).values(grille);
  console.log(`${grille.length} paliers tarifaires insérés.`);
}

seed()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
