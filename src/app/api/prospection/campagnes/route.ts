import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { campagnesProspection } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { campagneProspectionSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "campagnesProspection", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(campagnesProspection);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "campagnesProspection", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(
    campagneProspectionSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(campagnesProspection)
    .values(validation.donnees)
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
