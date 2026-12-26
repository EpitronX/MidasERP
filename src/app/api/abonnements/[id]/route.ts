import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { abonnements } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { abonnementSchema, validerCorps } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "abonnements", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(abonnementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [mis_a_jour] = await db
    .update(abonnements)
    .set({
      palier: d.palier,
      cycleFacturation: d.cycleFacturation || null,
      statut: d.statut,
      dateFin: d.dateFin ? new Date(d.dateFin) : null,
      miseAJourAutomatique: d.miseAJourAutomatique,
    })
    .where(eq(abonnements.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}
