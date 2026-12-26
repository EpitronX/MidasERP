import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { lieux } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "lieux", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(lieux);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "lieux", "ecriture");
  if (refus) return refus;

  const body = await request.json();

  if (!body.nom) {
    return NextResponse.json({ error: "Nom requis" }, { status: 400 });
  }

  const [cree] = await db
    .insert(lieux)
    .values({
      nom: body.nom,
      adresse: body.adresse ?? null,
      ville: body.ville ?? null,
      capacite: body.capacite ?? null,
      contact: body.contact ?? null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
