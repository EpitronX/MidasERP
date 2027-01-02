import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { contributionsCommunauteSignalements } from "@/db/schema";
import { verifierModerateur } from "@/lib/communaute-auth";
import {
  decisionSignalementCommunauteSchema,
  idSchema,
  lireCorps,
  validerCorps,
} from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierModerateur(request);
  if (refus) return refus;

  const { id } = await params;
  const identification = idSchema.safeParse(id);
  if (!identification.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(
    decisionSignalementCommunauteSchema,
    lecture.corps,
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [miseAJour] = await db
    .update(contributionsCommunauteSignalements)
    .set({ statut: validation.donnees.statut })
    .where(eq(contributionsCommunauteSignalements.id, id))
    .returning();

  if (!miseAJour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(miseAJour);
}
