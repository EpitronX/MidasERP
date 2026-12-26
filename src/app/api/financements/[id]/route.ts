import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { financements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { financementSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "financements", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [financement] = await db
    .select()
    .from(financements)
    .where(eq(financements.id, id))
    .limit(1);

  if (!financement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(financement);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "financements", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(financementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [mis_a_jour] = await db
    .update(financements)
    .set({
      organisme: d.organisme,
      montantDemande: d.montantDemande?.toString() ?? null,
      montantObtenu: d.montantObtenu?.toString() ?? null,
      statut: d.statut ?? "demande",
      alerte: d.alerte ?? false,
    })
    .where(eq(financements.id, id))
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
  return supprimerParId(request, "financements", financements, id);
}
