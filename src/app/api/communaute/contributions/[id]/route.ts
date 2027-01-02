import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { contributionsCommunaute } from "@/db/schema";
import { obtenirSessionCommunaute } from "@/lib/communaute-auth";
import {
  contributionCommunauteSchema,
  decisionModerationCommunauteSchema,
  idSchema,
  lireCorps,
  validerCorps,
} from "@/lib/validation";

async function obtenirContribution(id: string) {
  const [contribution] = await db
    .select()
    .from(contributionsCommunaute)
    .where(eq(contributionsCommunaute.id, id))
    .limit(1);
  return contribution;
}

// Public si publiée (incrémente le compteur de vues). Sinon, réservé à
// l'auteur ou à un modérateur (ex. relire une soumission en attente).
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const identification = idSchema.safeParse(id);
  if (!identification.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  const contribution = await obtenirContribution(id);
  if (!contribution) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  if (contribution.statut === "publie") {
    const [miseAJour] = await db
      .update(contributionsCommunaute)
      .set({ vues: sql`${contributionsCommunaute.vues} + 1` })
      .where(eq(contributionsCommunaute.id, id))
      .returning();
    return NextResponse.json(miseAJour);
  }

  const session = obtenirSessionCommunaute(request);
  const autorise =
    session &&
    (session.role === "moderateur" ||
      session.contributeurId === contribution.contributeurId);
  if (!autorise) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(contribution);
}

// Deux usages distincts sous le même PATCH :
// - l'auteur modifie sa fiche (titre, description...) tant qu'elle n'est pas
//   publiée ; toute modification d'une fiche rejetée la repasse à "soumis"
//   pour une nouvelle relecture.
// - un modérateur publie, rejette ou suspend (corps { statut, motifDecision }).
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const identification = idSchema.safeParse(id);
  if (!identification.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  const session = obtenirSessionCommunaute(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const contribution = await obtenirContribution(id);
  if (!contribution) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const corps = lecture.corps;

  if (
    session.role === "moderateur" &&
    typeof (corps as { statut?: unknown } | null)?.statut === "string"
  ) {
    const validation = validerCorps(decisionModerationCommunauteSchema, corps);
    if (!validation.succes) {
      return NextResponse.json({ error: validation.erreur }, { status: 400 });
    }

    const { statut, motifDecision } = validation.donnees;
    const [miseAJour] = await db
      .update(contributionsCommunaute)
      .set({
        statut,
        motifDecision: motifDecision || null,
        publieLe: statut === "publie" ? new Date() : contribution.publieLe,
        updatedAt: new Date(),
      })
      .where(eq(contributionsCommunaute.id, id))
      .returning();
    return NextResponse.json(miseAJour);
  }

  if (session.contributeurId !== contribution.contributeurId) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }
  if (contribution.statut === "publie" || contribution.statut === "suspendu") {
    return NextResponse.json(
      {
        error:
          "Une contribution publiée ou suspendue ne peut plus être modifiée directement par son auteur.",
      },
      { status: 409 },
    );
  }

  const validation = validerCorps(contributionCommunauteSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [miseAJour] = await db
    .update(contributionsCommunaute)
    .set({
      type: validation.donnees.type,
      titre: validation.donnees.titre,
      description: validation.donnees.description,
      urlRessource: validation.donnees.urlRessource || null,
      version: validation.donnees.version || null,
      statut: "soumis",
      motifDecision: null,
      updatedAt: new Date(),
    })
    .where(eq(contributionsCommunaute.id, id))
    .returning();

  return NextResponse.json(miseAJour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const identification = idSchema.safeParse(id);
  if (!identification.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  const session = obtenirSessionCommunaute(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const contribution = await obtenirContribution(id);
  if (!contribution) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const autorise =
    session.role === "moderateur" ||
    session.contributeurId === contribution.contributeurId;
  if (!autorise) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
  }

  await db
    .delete(contributionsCommunaute)
    .where(eq(contributionsCommunaute.id, id));
  return new NextResponse(null, { status: 204 });
}
