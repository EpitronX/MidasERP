import { NextRequest, NextResponse } from "next/server";
import { asc, eq, max } from "drizzle-orm";
import { db } from "@/db";
import { questionnaireQuestions } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { questionnaireQuestionSchema, validerCorps } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const liste = await db
    .select()
    .from(questionnaireQuestions)
    .where(eq(questionnaireQuestions.questionnaireId, id))
    .orderBy(asc(questionnaireQuestions.ordre));

  return NextResponse.json(liste);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(
    questionnaireQuestionSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [{ ordreMax }] = await db
    .select({ ordreMax: max(questionnaireQuestions.ordre) })
    .from(questionnaireQuestions)
    .where(eq(questionnaireQuestions.questionnaireId, id));

  const { options, ...reste } = validation.donnees;

  const [cree] = await db
    .insert(questionnaireQuestions)
    .values({
      ...reste,
      questionnaireId: id,
      ordre: validation.donnees.ordre ?? (ordreMax ?? -1) + 1,
      options: options ? JSON.stringify(options) : null,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
