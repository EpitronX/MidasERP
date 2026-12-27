import { NextRequest, NextResponse } from "next/server";
import { isNull } from "drizzle-orm";
import { db } from "@/db";
import { materiel } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { materielSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "materiel", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(materiel).where(isNull(materiel.supprimeLe));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "materiel", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(materielSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(materiel)
    .values(validation.donnees)
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
