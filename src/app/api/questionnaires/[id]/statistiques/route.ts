import { NextRequest, NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  questionnaireQuestions,
  questionnaireReponses,
  questionnaireReponseValeurs,
} from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { calculerStatistiques } from "@/lib/questionnaire-stats";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "pilotage");
  if (refus) return refus;

  const { id } = await params;

  const questions = await db
    .select()
    .from(questionnaireQuestions)
    .where(eq(questionnaireQuestions.questionnaireId, id))
    .orderBy(asc(questionnaireQuestions.ordre));

  const reponses = await db
    .select({ id: questionnaireReponses.id })
    .from(questionnaireReponses)
    .where(eq(questionnaireReponses.questionnaireId, id));

  const idsReponses = reponses.map((r) => r.id);
  const valeurs =
    idsReponses.length > 0
      ? await db
          .select({
            questionId: questionnaireReponseValeurs.questionId,
            valeur: questionnaireReponseValeurs.valeur,
          })
          .from(questionnaireReponseValeurs)
          .where(inArray(questionnaireReponseValeurs.reponseId, idsReponses))
      : [];

  const statistiques = calculerStatistiques(questions, valeurs, reponses.length);

  return NextResponse.json({
    nombreReponses: reponses.length,
    statistiques,
  });
}
