import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { modulesSignalements } from "@/db/schema";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { traitementSignalementSchema, validerCorps } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "modules", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const session = obtenirSession(request);

  const validation = validerCorps(traitementSignalementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [mis_a_jour] = await db
    .update(modulesSignalements)
    .set({
      statut: validation.donnees.statut,
      traitePar: session?.userId,
      traiteLe: new Date(),
    })
    .where(eq(modulesSignalements.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}
