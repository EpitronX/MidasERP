import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  contributionsCommunaute,
  contributionsCommunauteSignalements,
} from "@/db/schema";
import { verifierModerateur } from "@/lib/communaute-auth";

// File d'attente d'un modérateur : contributions en attente de première
// publication, et signalements ouverts sur des contributions déjà publiées.
export async function GET(request: NextRequest) {
  const refus = verifierModerateur(request);
  if (refus) return refus;

  const enAttente = await db
    .select()
    .from(contributionsCommunaute)
    .where(eq(contributionsCommunaute.statut, "soumis"))
    .orderBy(asc(contributionsCommunaute.createdAt));

  const signalements = await db
    .select({
      id: contributionsCommunauteSignalements.id,
      contributionId: contributionsCommunauteSignalements.contributionId,
      motif: contributionsCommunauteSignalements.motif,
      description: contributionsCommunauteSignalements.description,
      createdAt: contributionsCommunauteSignalements.createdAt,
      titreContribution: contributionsCommunaute.titre,
    })
    .from(contributionsCommunauteSignalements)
    .innerJoin(
      contributionsCommunaute,
      eq(
        contributionsCommunauteSignalements.contributionId,
        contributionsCommunaute.id,
      ),
    )
    .where(eq(contributionsCommunauteSignalements.statut, "ouvert"))
    .orderBy(asc(contributionsCommunauteSignalements.createdAt));

  return NextResponse.json({ enAttente, signalements });
}
