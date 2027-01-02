import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { diffusion, diffusionPlateformes, evenements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { calculerAvancementDiffusion, creerLignesDiffusionPourEvenement } from "@/lib/diffusion";

// Lignes de diffusion d'un événement (une par plateforme), plus les
// colonnes dérivées de l'indicateur (fiche technique, section 2).
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "evenements", "lecture");
  if (refus) return refus;

  const { id } = await params;

  const [evenement] = await db
    .select({ id: evenements.id, date: evenements.date })
    .from(evenements)
    .where(eq(evenements.id, id))
    .limit(1);

  if (!evenement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  let lignes = await db
    .select({
      id: diffusion.id,
      plateformeId: diffusion.plateformeId,
      plateforme: diffusionPlateformes.nom,
      obligatoire: diffusion.obligatoire,
      statut: diffusion.statut,
      url: diffusion.url,
      dateFaite: diffusion.dateFaite,
    })
    .from(diffusion)
    .innerJoin(
      diffusionPlateformes,
      eq(diffusion.plateformeId, diffusionPlateformes.id),
    )
    .where(eq(diffusion.evenementId, id));

  // Un événement créé avant l'ajout d'une plateforme (ou avant cette
  // fonctionnalité) peut n'avoir aucune ligne : on les crée à la volée, une
  // seule fois, sans jamais rien supprimer (migration additive).
  if (lignes.length === 0) {
    await creerLignesDiffusionPourEvenement(id);
    lignes = await db
      .select({
        id: diffusion.id,
        plateformeId: diffusion.plateformeId,
        plateforme: diffusionPlateformes.nom,
        obligatoire: diffusion.obligatoire,
        statut: diffusion.statut,
        url: diffusion.url,
        dateFaite: diffusion.dateFaite,
      })
      .from(diffusion)
      .innerJoin(
        diffusionPlateformes,
        eq(diffusion.plateformeId, diffusionPlateformes.id),
      )
      .where(eq(diffusion.evenementId, id));
  }

  const avancement = calculerAvancementDiffusion(lignes, evenement.date);

  return NextResponse.json({ lignes, avancement });
}
