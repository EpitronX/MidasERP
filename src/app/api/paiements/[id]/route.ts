import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { paiements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { paiementSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "paiements", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [paiement] = await db
    .select()
    .from(paiements)
    .where(eq(paiements.id, id))
    .limit(1);

  if (!paiement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(paiement);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "paiements", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(paiementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [mis_a_jour] = await db
    .update(paiements)
    .set({
      evenementId: d.evenementId ?? null,
      artisteId: d.artisteId ?? null,
      role: d.role ?? null,
      montantSaisi: d.montantSaisi?.toString() ?? null,
      montantCalcule: d.montantCalcule?.toString() ?? null,
      factureRecue: d.factureRecue ?? false,
      referenceFacture: d.referenceFacture ?? null,
      dateVersement: d.dateVersement ?? null,
    })
    .where(eq(paiements.id, id))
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
  return supprimerParId(request, "paiements", paiements, id);
}
