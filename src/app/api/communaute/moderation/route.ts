import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  contributionsCommunaute,
  contributionsCommunauteSignalements,
  forumFilsCommunaute,
  forumMessagesCommunaute,
  forumMessagesCommunauteSignalements,
} from "@/db/schema";
import { verifierModerateur } from "@/lib/communaute-auth";

// File d'attente d'un modérateur : contributions en attente de première
// publication, signalements ouverts sur des contributions déjà publiées,
// et signalements ouverts sur des messages du forum.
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

  const signalementsForum = await db
    .select({
      id: forumMessagesCommunauteSignalements.id,
      messageId: forumMessagesCommunauteSignalements.messageId,
      motif: forumMessagesCommunauteSignalements.motif,
      description: forumMessagesCommunauteSignalements.description,
      createdAt: forumMessagesCommunauteSignalements.createdAt,
      filId: forumMessagesCommunaute.filId,
      titreFil: forumFilsCommunaute.titre,
      contenuMessage: forumMessagesCommunaute.contenu,
    })
    .from(forumMessagesCommunauteSignalements)
    .innerJoin(
      forumMessagesCommunaute,
      eq(forumMessagesCommunauteSignalements.messageId, forumMessagesCommunaute.id),
    )
    .innerJoin(
      forumFilsCommunaute,
      eq(forumMessagesCommunaute.filId, forumFilsCommunaute.id),
    )
    .where(eq(forumMessagesCommunauteSignalements.statut, "ouvert"))
    .orderBy(asc(forumMessagesCommunauteSignalements.createdAt));

  return NextResponse.json({ enAttente, signalements, signalementsForum });
}
