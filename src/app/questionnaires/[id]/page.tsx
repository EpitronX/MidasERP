import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { questionnaires, questionnaireQuestions } from "@/db/schema-metier";
import QuestionnaireForm from "./questionnaire-form";
import QuestionsEditeur from "./questions-editeur";

export const dynamic = "force-dynamic";

export default async function QuestionnaireDetailPage({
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
    .from(questionnaireQuestions)
    .where(eq(questionnaireQuestions.questionnaireId, id))
    .orderBy(asc(questionnaireQuestions.ordre));

  return (
    <main>
      <h1>{questionnaire.titre}</h1>
      <QuestionnaireForm questionnaire={questionnaire} />
      <h2>Questions</h2>
      <QuestionsEditeur questionnaireId={id} questionsInitiales={questions} />
    </main>
  );
}
