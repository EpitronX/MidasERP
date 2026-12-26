import { asc, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import {
  questionnaires,
  questionnaireQuestions,
  questionnaireReponses,
  questionnaireReponseValeurs,
} from "@/db/schema-metier";
import { calculerStatistiques } from "@/lib/questionnaire-stats";

export const dynamic = "force-dynamic";

export default async function StatistiquesQuestionnairePage({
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

  return (
    <main>
      <h1>Statistiques — {questionnaire.titre}</h1>
      <p>{reponses.length} réponse(s) reçue(s).</p>

      {statistiques.map((stat) => (
        <section key={stat.questionId}>
          <h2>{stat.libelle}</h2>
          {stat.type === "choix" && (
            <ul>
              {stat.repartition.map((r) => (
                <li key={r.option}>
                  {r.option} : {r.nombre}
                </li>
              ))}
              {stat.sansReponse > 0 && <li>Sans réponse : {stat.sansReponse}</li>}
            </ul>
          )}
          {stat.type === "echelle" && (
            <p>
              Moyenne : {stat.moyenne !== null ? stat.moyenne.toFixed(1) : "—"} (
              {stat.nombre} réponse(s))
            </p>
          )}
          {stat.type === "oui_non" && (
            <ul>
              <li>Oui : {stat.oui}</li>
              <li>Non : {stat.non}</li>
              {stat.sansReponse > 0 && <li>Sans réponse : {stat.sansReponse}</li>}
            </ul>
          )}
          {stat.type === "texte" && (
            <ul>
              {stat.reponses.map((r, index) => (
                <li key={index}>{r}</li>
              ))}
              {stat.reponses.length === 0 && <li>Aucune réponse.</li>}
            </ul>
          )}
        </section>
      ))}

      {statistiques.length === 0 && <p>Aucune question dans ce questionnaire.</p>}
    </main>
  );
}
