import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { questionnaires, questionnaireQuestions } from "@/db/schema-metier";
import RepondreForm from "./repondre-form";

export const dynamic = "force-dynamic";

export default async function RepondreQuestionnairePage({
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

  if (questionnaire.statut !== "publie") {
    return (
      <main>
        <h1>{questionnaire.titre}</h1>
        <p>Ce questionnaire n&apos;accepte pas de réponses actuellement.</p>
      </main>
    );
  }

  const questions = await db
    .select()
    .from(questionnaireQuestions)
    .where(eq(questionnaireQuestions.questionnaireId, id))
    .orderBy(asc(questionnaireQuestions.ordre));

  return (
    <main>
      <h1>{questionnaire.titre}</h1>
      {questionnaire.description && <p>{questionnaire.description}</p>}
      <RepondreForm questionnaireId={id} questions={questions} />
    </main>
  );
}
