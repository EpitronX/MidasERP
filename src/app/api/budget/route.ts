import { NextRequest, NextResponse } from "next/server";
import { isNull } from "drizzle-orm";
import { db } from "@/db";
import { budget } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { budgetSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "budget", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(budget).where(isNull(budget.supprimeLe));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "budget", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(budgetSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(budget)
    .values({
      annee: d.annee,
      poste: d.poste,
      sens: d.sens,
      montantPrevu: d.montantPrevu.toString(),
      alerte: d.alerte ?? false,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
