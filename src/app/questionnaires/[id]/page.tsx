import { asc, eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { questionnaires, questionsQuestionnaire } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { idSchema } from "@/lib/validation";
import QuestionnaireBuilder from "./questionnaire-builder";

export const dynamic = "force-dynamic";

export default async function QuestionnairePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Garde de rôle (défense en profondeur) : l'éditeur de questions ouvre
  // l'intégralité des réponses. Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "questionnaires", "lecture")
  ) {
    redirect("/");
  }

  const { id } = await params;

  // IDOR : un identifiant non UUID ne part jamais vers la base, il est
  // rejeté en 404 local.
  if (!idSchema.safeParse(id).success) {
    notFound();
  }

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
