import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { forumMessagesCommunauteSignalements } from "@/db/schema";
import { verifierModerateur } from "@/lib/communaute-auth";
import { decisionSignalementCommunauteSchema, validerCorps } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierModerateur(request);
  if (refus) return refus;

  const { id } = await params;
  const validation = validerCorps(
    decisionSignalementCommunauteSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [miseAJour] = await db
    .update(forumMessagesCommunauteSignalements)
    .set({ statut: validation.donnees.statut })
    .where(eq(forumMessagesCommunauteSignalements.id, id))
    .returning();

  if (!miseAJour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(miseAJour);
}
