import { NextRequest, NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  questionsQuestionnaire,
  reponsesQuestionnaire,
  reponsesValeurs,
} from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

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

  const statistiques = questions.map((question) => {
    const valeursQuestion = valeurs
      .filter((ligne) => ligne.questionId === question.id)
      .flatMap((ligne) => ligne.valeur.split("\n"));

    if (question.type === "texte_court" || question.type === "texte_long" || question.type === "email" || question.type === "date") {
      return {
        questionId: question.id,
        libelle: question.libelle,
        type: question.type,
        reponses: valeursQuestion,
      };
    }

    const decompte = new Map<string, number>();
    for (const valeur of valeursQuestion) {
      decompte.set(valeur, (decompte.get(valeur) ?? 0) + 1);
    }

    return {
      questionId: question.id,
      libelle: question.libelle,
      type: question.type,
      decompte: Array.from(decompte.entries()).map(([valeur, nombre]) => ({
        valeur,
        nombre,
      })),
    };
  });

  return NextResponse.json({
    nombreReponses: reponses.length,
    statistiques,
  });
}
