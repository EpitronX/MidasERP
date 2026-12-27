import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { demandesApprobation } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { obtenirSession } from "@/lib/autorisation";
import { demandeApprobationRejetSchema, validerCorps } from "@/lib/validation";

// Rejette une demande en attente : rien n'est créé, mais la demande reste
// visible (statut "rejetee", motif obligatoire) — pas de suppression de
// données, conformément à la règle du projet.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "demandesApprobation", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const validation = validerCorps(
    demandeApprobationRejetSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [demande] = await db
    .select()
    .from(demandesApprobation)
    .where(eq(demandesApprobation.id, id))
    .limit(1);

  if (!demande) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (demande.statut !== "en_attente") {
    return NextResponse.json(
      { error: "Cette demande a déjà été traitée." },
      { status: 409 },
    );
  }

  const [mise_a_jour] = await db
    .update(demandesApprobation)
    .set({
      statut: "rejetee",
      motifRejet: validation.donnees.motif,
      traiteParId: obtenirSession(request)?.userId,
      traiteLe: new Date(),
    })
    .where(eq(demandesApprobation.id, id))
    .returning();

  return NextResponse.json(mise_a_jour);
}
