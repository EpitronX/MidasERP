import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { questionnaires } from "@/db/schema-metier";
import StatistiquesQuestionnaire from "./statistiques-questionnaire";

export const dynamic = "force-dynamic";

export default async function StatistiquesPage({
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

  return (
    <main>
      <h1>Statistiques — {questionnaire.titre}</h1>
      <StatistiquesQuestionnaire questionnaireId={questionnaire.id} />
    </main>
  );
}
