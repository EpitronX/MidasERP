import { eq } from "drizzle-orm";
import { db } from "../db";
import { diffusionPlateformes, diffusion, evenements } from "../db/schema-metier";
import { creerLignesDiffusionPourEvenement } from "../lib/diffusion";

// Pose les 9 plateformes de diffusion par défaut (fiche technique du
// 27/12/2026) si elles n'existent pas déjà, puis crée les lignes de
// diffusion manquantes pour les événements déjà existants. Entièrement
// additif et réexécutable sans risque : une plateforme déjà présente
// (même nom) n'est jamais recréée ni modifiée, aucune ligne de diffusion
// existante n'est touchée.
//
// Usage : DATABASE_URL=... npm run db:init-diffusion

const PLATEFORMES_PAR_DEFAUT: { nom: string; obligatoire: boolean; ordre: number }[] = [
  { nom: "HelloAsso", obligatoire: true, ordre: 1 },
  { nom: "Google Calendar", obligatoire: true, ordre: 2 },
  { nom: "OpenAgenda", obligatoire: true, ordre: 3 },
  { nom: "JDS", obligatoire: true, ordre: 4 },
  { nom: "Infolocale", obligatoire: true, ordre: 5 },
  { nom: "COZE", obligatoire: true, ordre: 6 },
  { nom: "Linktree", obligatoire: true, ordre: 7 },
  { nom: "Presse", obligatoire: false, ordre: 8 },
  { nom: "Affichage", obligatoire: false, ordre: 9 },
];

async function initialiser() {
  let creees = 0;
  for (const plateforme of PLATEFORMES_PAR_DEFAUT) {
    const [existante] = await db
      .select({ id: diffusionPlateformes.id })
      .from(diffusionPlateformes)
      .where(eq(diffusionPlateformes.nom, plateforme.nom))
      .limit(1);

    if (!existante) {
      await db.insert(diffusionPlateformes).values(plateforme);
      creees++;
    }
  }
  console.log(`${creees} plateforme(s) de diffusion créée(s) (sur ${PLATEFORMES_PAR_DEFAUT.length} attendues).`);

  const tousEvenements = await db
    .select({ id: evenements.id })
    .from(evenements);

  let lignesInitiees = 0;
  for (const evenement of tousEvenements) {
    const [uneLigne] = await db
      .select({ id: diffusion.id })
      .from(diffusion)
      .where(eq(diffusion.evenementId, evenement.id))
      .limit(1);

    if (!uneLigne) {
      await creerLignesDiffusionPourEvenement(evenement.id);
      lignesInitiees++;
    }
  }
  console.log(`Lignes de diffusion initiées pour ${lignesInitiees} événement(s) existant(s) sans ligne.`);
}

initialiser()
  .then(() => process.exit(0))
  .catch((erreur) => {
    console.error(erreur);
    process.exit(1);
  });
