import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { questionnaires } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { lireCorps, questionnaireSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "questionnaires", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(questionnaires)
    .orderBy(desc(questionnaires.createdAt));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "questionnaires", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(questionnaireSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const session = obtenirSession(request);

  const [cree] = await db
    .insert(questionnaires)
    .values({
      titre: validation.donnees.titre,
      description: validation.donnees.description || null,
      statut: validation.donnees.statut ?? "brouillon",
      accesPublic: validation.donnees.accesPublic ?? false,
      modele: validation.donnees.modele || null,
      createdBy: session?.userId ?? null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
