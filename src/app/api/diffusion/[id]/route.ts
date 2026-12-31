import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { diffusion, evenements } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { accesAutorise } from "@/lib/rls";
import {
  diffusionMajSchema,
  idSchema,
  lireCorps,
  validerCorps,
} from "@/lib/validation";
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
  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(diffusionMajSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  // P1-1 : scoping par portefeuille avant toute écriture. Une ligne de
  // diffusion n'a pas de responsableId propre : le périmètre est celui de
  // l'événement auquel elle appartient. Miroir exact de
  // src/app/api/evenements/[id]/route.ts:23-25 — hors périmètre = 404
  // "Introuvable" (jamais 403, pour ne pas révéler l'existence d'une ligne
  // d'un autre responsable). Rôle filtré (gestionnaire, mc) uniquement,
  // src/lib/rls.ts ; un gestionnaire ne coche donc plus la checklist
  // d'un événement d'un autre responsable (audit r9en:465 / c411 DF2).
  const [ligne] = await db
    .select({ evenementId: diffusion.evenementId })
    .from(diffusion)
    .where(eq(diffusion.id, id))
    .limit(1);

  if (!ligne) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const [evenementResp] = await db
    .select({ responsableId: evenements.responsableId })
    .from(evenements)
    .where(eq(evenements.id, ligne.evenementId))
    .limit(1);

  if (
    !evenementResp ||
    !accesAutorise(obtenirSession(request), evenementResp.responsableId)
  ) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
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
