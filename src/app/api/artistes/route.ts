import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { artistes } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { clauseResponsable } from "@/lib/rls";
import { artisteSchema, lireCorps, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "artistes", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(artistes)
    .where(clauseResponsable(obtenirSession(request), artistes.responsableId));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "artistes", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(artisteSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const cree = await creerAvecAudit(request, artistes, "artistes", validation.donnees);

  return NextResponse.json(cree, { status: 201 });
}
