import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { tauxTva } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { lireCorps, tauxTvaSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "tauxTva", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(tauxTva);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "tauxTva", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const validation = validerCorps(tauxTvaSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(tauxTva)
    .values({ ...validation.donnees, taux: validation.donnees.taux.toString() })
    .returning();
  return NextResponse.json(cree, { status: 201 });
}
