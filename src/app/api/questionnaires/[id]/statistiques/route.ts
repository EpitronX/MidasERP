import { NextRequest, NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  questionsQuestionnaire,
  reponsesQuestionnaire,
  reponsesValeurs,
} from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { calculerStatistiques } from "@/lib/questionnaire-stats";

// Statistiques agrégées, jamais les coordonnées individuelles des
// répondants : décompte par choix pour choix_unique/choix_multiple/echelle,
// liste des réponses brutes pour les champs texte.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "questionnaires", "lecture");
  if (refus) return refus;

  const { id } = await params;

  const questions = await db
    .select()
    .from(questionsQuestionnaire)
    .where(eq(questionsQuestionnaire.questionnaireId, id))
    .orderBy(asc(questionsQuestionnaire.ordre));

  const reponses = await db
    .select({ id: reponsesQuestionnaire.id })
    .from(reponsesQuestionnaire)
    .where(eq(reponsesQuestionnaire.questionnaireId, id));

  const idsQuestions = questions.map((question) => question.id);
  const valeurs =
    idsQuestions.length > 0
      ? await db
          .select()
          .from(reponsesValeurs)
          .where(inArray(reponsesValeurs.questionId, idsQuestions))
      : [];

  const statistiques = calculerStatistiques(questions, valeurs);

  return NextResponse.json({
    nombreReponses: reponses.length,
    statistiques,
  });
}
