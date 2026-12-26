import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { budget } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { budgetSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "budget", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [ligne] = await db
    .select()
    .from(budget)
    .where(eq(budget.id, id))
    .limit(1);

  if (!ligne) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(ligne);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "budget", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(budgetSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [mis_a_jour] = await db
    .update(budget)
    .set({
      annee: d.annee,
      poste: d.poste,
      sens: d.sens,
      montantPrevu: d.montantPrevu.toString(),
      alerte: d.alerte ?? false,
    })
    .where(eq(budget.id, id))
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
  return supprimerParId(request, "budget", budget, id);
}
