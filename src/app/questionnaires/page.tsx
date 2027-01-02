import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { questionnaires } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

const LIBELLES_STATUT: Record<string, string> = {
  brouillon: "Brouillon",
  publie: "Publié",
  archive: "Archivé",
};

export default async function QuestionnairesPage() {
  // Garde de rôle (défense en profondeur) : la MATRICE est deny-by-default,
  // `artiste` n'a aucun droit table-wide sur `questionnaires`. Placée AVANT
  // toute requête : un rôle non autorisé ne doit pas même interroger la base.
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

  const peutEcrire = estAutorise(session.role as Role, "questionnaires", "ecriture");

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
      {peutEcrire && <Link href="/questionnaires/nouveau">Nouveau questionnaire</Link>}
      <table>
        <thead>
          <tr>
            <th>Titre</th>
            <th>Statut</th>
            <th>Accès public</th>
          </tr>
        </thead>
        <tbody>
          {liste.length === 0 && (
            <tr>
              <td colSpan={3}>Aucun questionnaire pour le moment.</td>
            </tr>
          )}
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
