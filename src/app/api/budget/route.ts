import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { budget } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { budgetSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "budget", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(budget);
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
  const cree = await creerAvecAudit(request, budget, "budget", {
    annee: d.annee,
    poste: d.poste,
    sens: d.sens,
    montantPrevu: d.montantPrevu.toString(),
    alerte: d.alerte ?? false,
  });

  return NextResponse.json(cree, { status: 201 });
}
