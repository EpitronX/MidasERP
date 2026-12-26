import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { whatsappGroupes } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { whatsappGroupeSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "whatsappGroupes", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(whatsappGroupes);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "whatsappGroupes", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(whatsappGroupeSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(whatsappGroupes)
    .values(validation.donnees)
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
