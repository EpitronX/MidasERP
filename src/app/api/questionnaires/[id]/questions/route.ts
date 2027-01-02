import { NextRequest, NextResponse } from "next/server";
import { asc, eq, count } from "drizzle-orm";
import { db } from "@/db";
import { questionsQuestionnaire } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import {
  idSchema,
  lireCorps,
  questionQuestionnaireSchema,
  validerCorps,
} from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const validationId = idSchema.safeParse(id);
  if (!validationId.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }
  const liste = await db
    .select()
    .from(questionsQuestionnaire)
    .where(eq(questionsQuestionnaire.questionnaireId, id))
    .orderBy(asc(questionsQuestionnaire.ordre));
  return NextResponse.json(liste);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const validationId = idSchema.safeParse(id);
  if (!validationId.success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const validation = validerCorps(questionQuestionnaireSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [{ valeur: nombreActuel }] = await db
    .select({ valeur: count() })
    .from(questionsQuestionnaire)
    .where(eq(questionsQuestionnaire.questionnaireId, id));

  const [cree] = await db
    .insert(questionsQuestionnaire)
    .values({
      questionnaireId: id,
      type: validation.donnees.type,
      libelle: validation.donnees.libelle,
      obligatoire: validation.donnees.obligatoire ?? false,
      ordre: validation.donnees.ordre ?? nombreActuel,
      options: validation.donnees.options || null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
