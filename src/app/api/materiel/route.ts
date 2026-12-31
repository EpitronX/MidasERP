import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { materiel } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { materielSchema, lireCorps, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "materiel", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(materiel);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "materiel", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(materielSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const cree = await creerAvecAudit(request, materiel, "materiel", validation.donnees);

  return NextResponse.json(cree, { status: 201 });
}
