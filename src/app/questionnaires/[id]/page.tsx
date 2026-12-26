import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/db";
import { questionnaires, questionsQuestionnaire } from "@/db/schema-metier";
import QuestionnaireBuilder from "./questionnaire-builder";

export const dynamic = "force-dynamic";

export default async function QuestionnairePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [questionnaire] = await db
    .select()
    .from(questionnaires)
    .where(eq(questionnaires.id, id))
    .limit(1);

  if (!questionnaire) {
    notFound();
  }

  const questions = await db
    .select()
    .from(questionsQuestionnaire)
    .where(eq(questionsQuestionnaire.questionnaireId, id))
    .orderBy(asc(questionsQuestionnaire.ordre));

  const enTetes = await headers();
  const origine = `https://${enTetes.get("host")}`;

  return (
    <main>
      <h1>{questionnaire.titre}</h1>
      <QuestionnaireBuilder
        questionnaire={questionnaire}
        questionsInitiales={questions}
        lienReponse={`${origine}/repondre/${questionnaire.id}`}
      />
    </main>
  );
}
