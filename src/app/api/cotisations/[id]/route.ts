import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { cotisations } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { cotisationSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "cotisations", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [cotisation] = await db
    .select()
    .from(cotisations)
    .where(eq(cotisations.id, id))
    .limit(1);

  if (!cotisation) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(cotisation);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "cotisations", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(cotisationSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [mis_a_jour] = await db
    .update(cotisations)
    .set({
      adherentId: d.adherentId,
      annee: d.annee,
      montant: d.montant.toString(),
      datePaiement: d.datePaiement ?? null,
    })
    .where(eq(cotisations.id, id))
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
  return supprimerParId(request, "cotisations", cotisations, id);
}
