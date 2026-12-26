import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { questionnaires } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

// Libre-service : tout utilisateur connecté (quel que soit son rôle) peut
// répondre à un questionnaire publié, cf. POST /api/questionnaires/[id]/reponses.
// Cette page ne sert qu'à donner un accès simple au rôle artiste, qui n'a
// pas d'entrée dans la matrice de droits des questionnaires.
export default async function MesQuestionnairesPage() {
  const liste = await db
    .select({ id: questionnaires.id, titre: questionnaires.titre })
    .from(questionnaires)
    .where(eq(questionnaires.statut, "publie"))
    .orderBy(desc(questionnaires.createdAt));

  return (
    <main>
      <h1>Questionnaires</h1>
      <ul>
        {liste.map((questionnaire) => (
          <li key={questionnaire.id}>
            <Link href={`/questionnaires/${questionnaire.id}/repondre`}>
              {questionnaire.titre}
            </Link>
          </li>
        ))}
      </ul>
      {liste.length === 0 && <p>Aucun questionnaire disponible pour l&apos;instant.</p>}
    </main>
  );
}
