import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { cotisations } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { cotisationSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "cotisations", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(cotisations);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "cotisations", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(cotisationSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const cree = await creerAvecAudit(request, cotisations, "cotisations", {
    adherentId: d.adherentId,
    annee: d.annee,
    montant: d.montant.toString(),
    datePaiement: d.datePaiement ?? null,
  });

  return NextResponse.json(cree, { status: 201 });
}
