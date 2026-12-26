import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { artistes } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "artistes", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(artistes);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "artistes", "ecriture");
  if (refus) return refus;

  const body = await request.json();

  if (!body.nom) {
    return NextResponse.json({ error: "Nom requis" }, { status: 400 });
  }

  const [cree] = await db
    .insert(artistes)
    .values({
      nom: body.nom,
      email: body.email ?? null,
      telephone: body.telephone ?? null,
      statutSocial: body.statutSocial ?? null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
