import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { diffusion, evenements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { diffusionMajSchema, validerCorps } from "@/lib/validation";
import {
  calculerAvancementDiffusion,
  synchroniserCommunicationLancee,
} from "@/lib/diffusion";

// Coche/décoche une ligne de diffusion (une plateforme d'un événement) et
// renseigne son URL. Recalcule ensuite l'indicateur de l'événement et fait
// passer "Communication lancée" à Oui si l'indicateur devient "Complète"
// (fiche technique, section 7), sauf si elle a été forcée manuellement.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "evenements", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(diffusionMajSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [mis_a_jour] = await db
    .update(diffusion)
    .set({
      statut: validation.donnees.statut,
      url: validation.donnees.url || null,
      dateFaite:
        validation.donnees.statut === "fait"
          ? new Date().toISOString().slice(0, 10)
          : null,
    })
    .where(eq(diffusion.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const [evenement] = await db
    .select({ date: evenements.date })
    .from(evenements)
    .where(eq(evenements.id, mis_a_jour.evenementId))
    .limit(1);

  if (evenement) {
    const lignes = await db
      .select({ obligatoire: diffusion.obligatoire, statut: diffusion.statut })
      .from(diffusion)
      .where(eq(diffusion.evenementId, mis_a_jour.evenementId));

    const avancement = calculerAvancementDiffusion(lignes, evenement.date);
    await synchroniserCommunicationLancee(mis_a_jour.evenementId, avancement.etat);
  }

  return NextResponse.json(mis_a_jour);
}
