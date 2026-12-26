import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { questionnaires } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { questionnaireSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [trouve] = await db
    .select()
    .from(questionnaires)
    .where(eq(questionnaires.id, id));

  if (!trouve) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  return NextResponse.json(trouve);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(questionnaireSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [mis_a_jour] = await db
    .update(questionnaires)
    .set({
      titre: validation.donnees.titre,
      description: validation.donnees.description || null,
      statut: validation.donnees.statut ?? "brouillon",
      accesPublic: validation.donnees.accesPublic ?? false,
      modele: validation.donnees.modele || null,
    })
    .where(eq(questionnaires.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "questionnaires", questionnaires, id);
}
