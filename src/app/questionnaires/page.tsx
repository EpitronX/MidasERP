import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { questionnaires } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

const LIBELLES_STATUT: Record<string, string> = {
  brouillon: "Brouillon",
  publie: "Publié",
  archive: "Archivé",
};

export default async function QuestionnairesPage() {
  const liste = await db
    .select()
    .from(questionnaires)
    .orderBy(desc(questionnaires.createdAt));

  return (
    <main>
      <h1>Questionnaires</h1>
      <p>
        Éditeur de questionnaires (type Google Forms) : satisfaction,
        inscriptions... Un questionnaire marqué « accès public » et « publié »
        devient joignable sans connexion via son lien de réponse.
      </p>
      <Link href="/questionnaires/nouveau">Nouveau questionnaire</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Titre</th>
            <th scope="col">Statut</th>
            <th scope="col">Accès public</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((questionnaire) => (
            <tr key={questionnaire.id}>
              <td>
                <Link href={`/questionnaires/${questionnaire.id}`}>
                  {questionnaire.titre}
                </Link>
              </td>
              <td>{LIBELLES_STATUT[questionnaire.statut]}</td>
              <td>{questionnaire.accesPublic ? "Oui" : "Non"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
