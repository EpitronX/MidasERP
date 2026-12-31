import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { dons } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { donSchema, lireCorps, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "dons", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(dons);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "dons", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(donSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(dons)
    .values({
      donateurId: d.donateurId || null,
      montant: d.montant.toString(),
      dateDon: d.dateDon || null,
      commentaire: d.commentaire || null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
