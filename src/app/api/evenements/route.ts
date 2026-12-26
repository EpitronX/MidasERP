import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "evenements", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(evenements)
    .orderBy(desc(evenements.date));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "evenements", "ecriture");
  if (refus) return refus;

  const body = await request.json();

  if (!body.nom || !body.date) {
    return NextResponse.json(
      { error: "Nom et date requis" },
      { status: 400 },
    );
  }

  const [cree] = await db
    .insert(evenements)
    .values({
      nom: body.nom,
      date: body.date,
      lieuId: body.lieuId ?? null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
