import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  contributionsCommunaute,
  contributionsCommunauteSignalements,
} from "@/db/schema";
import {
  idSchema,
  lireCorps,
  signalementCommunauteSchema,
  validerCorps,
} from "@/lib/validation";

// Signaler ne requiert aucun compte : n'importe qui ayant vu une
// contribution publiée (son lien est public) doit pouvoir la signaler.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const idValide = idSchema.safeParse(id);
  if (!idValide.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const [contribution] = await db
    .select({ id: contributionsCommunaute.id })
    .from(contributionsCommunaute)
    .where(eq(contributionsCommunaute.id, id))
    .limit(1);
  if (!contribution) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const validation = validerCorps(signalementCommunauteSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(contributionsCommunauteSignalements)
    .values({
      contributionId: id,
      motif: validation.donnees.motif,
      description: validation.donnees.description || null,
      signaleParEmail: validation.donnees.signaleParEmail || null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
