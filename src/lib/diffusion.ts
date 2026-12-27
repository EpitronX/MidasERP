import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  diffusion,
  diffusionPlateformes,
  evenements,
} from "@/db/schema-metier";
import {
  calculerAvancementDiffusion,
  type EtatDiffusion,
  type LigneDiffusion,
  type AvancementDiffusion,
} from "./diffusion-calcul";

export {
  calculerAvancementDiffusion,
  LIBELLES_ETAT_DIFFUSION,
  classeBadgeDiffusion,
} from "./diffusion-calcul";
export type { EtatDiffusion, LigneDiffusion, AvancementDiffusion } from "./diffusion-calcul";

// À l'insertion d'un nouvel événement : crée une ligne Diffusion par
// plateforme active, en figeant le caractère obligatoire du moment (voir
// commentaire sur diffusionPlateformes dans schema-metier.ts).
export async function creerLignesDiffusionPourEvenement(evenementId: string) {
  const plateformesActives = await db
    .select()
    .from(diffusionPlateformes)
    .where(eq(diffusionPlateformes.actif, true));

  if (plateformesActives.length === 0) return;

  await db.insert(diffusion).values(
    plateformesActives.map((plateforme) => ({
      evenementId,
      plateformeId: plateforme.id,
      obligatoire: plateforme.obligatoire,
    })),
  );
}

// Cohabitation avec "Communication lancée" (fiche section 7) : quand l'état
// de diffusion devient "complete", Communication lancée passe à true tout
// seul, sauf si elle a été forcée manuellement (auquel cas l'écran affiche
// "N/A" à la place de l'état, voir calculerEtatAffiche ci-dessous).
export async function synchroniserCommunicationLancee(
  evenementId: string,
  etat: EtatDiffusion,
) {
  if (etat !== "complete") return;

  const [evenement] = await db
    .select({
      communicationLancee: evenements.communicationLancee,
      communicationForcee: evenements.communicationForcee,
    })
    .from(evenements)
    .where(eq(evenements.id, evenementId))
    .limit(1);

  if (!evenement || evenement.communicationForcee || evenement.communicationLancee) {
    return;
  }

  await db
    .update(evenements)
    .set({ communicationLancee: true })
    .where(eq(evenements.id, evenementId));
}

export async function obtenirAvancementDiffusionPourEvenements(
  evenementIds: string[],
  dateParEvenementId: Record<string, string>,
): Promise<Record<string, AvancementDiffusion>> {
  if (evenementIds.length === 0) return {};

  const lignes = await db
    .select({
      evenementId: diffusion.evenementId,
      obligatoire: diffusion.obligatoire,
      statut: diffusion.statut,
    })
    .from(diffusion)
    .where(inArray(diffusion.evenementId, evenementIds));

  const parEvenement = new Map<string, LigneDiffusion[]>();
  for (const ligne of lignes) {
    const liste = parEvenement.get(ligne.evenementId) ?? [];
    liste.push({ obligatoire: ligne.obligatoire, statut: ligne.statut });
    parEvenement.set(ligne.evenementId, liste);
  }

  const resultat: Record<string, AvancementDiffusion> = {};
  for (const id of evenementIds) {
    const date = dateParEvenementId[id];
    if (!date) continue;
    resultat[id] = calculerAvancementDiffusion(parEvenement.get(id) ?? [], date);
  }
  return resultat;
}
