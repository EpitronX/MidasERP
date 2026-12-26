import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { questionnaireQuestions } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { questionnaireQuestionSchema, validerCorps } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ questionId: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "ecriture");
  if (refus) return refus;

  const { questionId } = await params;

  const validation = validerCorps(
    questionnaireQuestionSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { options, ...reste } = validation.donnees;

  const [mis_a_jour] = await db
    .update(questionnaireQuestions)
    .set({ ...reste, options: options ? JSON.stringify(options) : null })
    .where(eq(questionnaireQuestions.id, questionId))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ questionId: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "ecriture");
  if (refus) return refus;

  const { questionId } = await params;

  const [supprime] = await db
    .delete(questionnaireQuestions)
    .where(eq(questionnaireQuestions.id, questionId))
    .returning();

  if (!supprime) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
