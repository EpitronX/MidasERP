import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { evenementMajSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";
import { validerEtPreparerChampsPersonnalises } from "@/lib/champs-personnalises";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "evenements", "lecture");
  if (refus) return refus;

  const { id } = await params;

  const [evenement] = await db
    .select()
    .from(evenements)
    .where(eq(evenements.id, id))
    .limit(1);

  if (!evenement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(evenement);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "evenements", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const corps = await request.json();

  const validation = validerCorps(evenementMajSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const champsPersonnalises = await validerEtPreparerChampsPersonnalises(
    "evenement",
    corps.champsPersonnalises,
  );
  if (!champsPersonnalises.succes) {
    return NextResponse.json(
      { error: champsPersonnalises.erreur },
      { status: 400 },
    );
  }

  const [mis_a_jour] = await db
    .update(evenements)
    .set({
      nom: validation.donnees.nom,
      date: validation.donnees.date,
      lieuId: validation.donnees.lieuId ?? null,
      statut: validation.donnees.statut,
      archive: validation.donnees.archive,
      champsPersonnalises: champsPersonnalises.donnees,
    })
    .where(eq(evenements.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "evenements", evenements, id);
}
