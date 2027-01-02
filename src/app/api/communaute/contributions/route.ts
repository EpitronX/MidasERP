import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contributionsCommunaute } from "@/db/schema";
import {
  obtenirSessionCommunaute,
  verifierSessionCommunaute,
} from "@/lib/communaute-auth";
import {
  contributionCommunauteSchema,
  lireCorps,
  validerCorps,
} from "@/lib/validation";

// Public : uniquement les contributions publiées (jamais "soumis" tant que
// non validées par un modérateur). ?mine=1 exige une session et renvoie les
// contributions du contributeur connecté, quel que soit leur statut.
export async function GET(request: NextRequest) {
  const mine = request.nextUrl.searchParams.get("mine") === "1";
  const type = request.nextUrl.searchParams.get("type");

  if (mine) {
    const refus = verifierSessionCommunaute(request);
    if (refus) return refus;
    const session = obtenirSessionCommunaute(request)!;

    const liste = await db
      .select()
      .from(contributionsCommunaute)
      .where(eq(contributionsCommunaute.contributeurId, session.contributeurId))
      .orderBy(desc(contributionsCommunaute.createdAt));
    return NextResponse.json(liste);
  }

  const conditions = [eq(contributionsCommunaute.statut, "publie")];
  if (type === "module" || type === "questionnaire") {
    conditions.push(eq(contributionsCommunaute.type, type));
  }

  const liste = await db
    .select()
    .from(contributionsCommunaute)
    .where(and(...conditions))
    .orderBy(desc(contributionsCommunaute.publieLe));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierSessionCommunaute(request);
  if (refus) return refus;
  const session = obtenirSessionCommunaute(request)!;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(contributionCommunauteSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(contributionsCommunaute)
    .values({
      contributeurId: session.contributeurId,
      type: validation.donnees.type,
      titre: validation.donnees.titre,
      description: validation.donnees.description,
      urlRessource: validation.donnees.urlRessource || null,
      version: validation.donnees.version || null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
