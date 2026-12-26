import Link from "next/link";
import { cookies } from "next/headers";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { questionnaires } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";
import { estAutorise, type Role } from "@/lib/autorisation";

export const dynamic = "force-dynamic";

const LIBELLE_STATUT: Record<string, string> = {
  brouillon: "Brouillon",
  publie: "Publié",
  ferme: "Fermé",
};

export default async function QuestionnairesPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );
  const role = (session?.role ?? "") as Role;
  const peutEditer = estAutorise(role, "questionnaires", "ecriture");
  const peutPiloter = estAutorise(role, "questionnaires", "pilotage");
  const peutSupprimer = estAutorise(role, "questionnaires", "suppression");

  const liste = await db
    .select()
    .from(questionnaires)
    .orderBy(desc(questionnaires.createdAt));

  return (
    <main>
      <h1>Questionnaires</h1>
      {peutEditer && (
        <Link href="/questionnaires/nouveau">Nouveau questionnaire</Link>
      )}
      <table>
        <thead>
          <tr>
            <th>Titre</th>
            <th>Statut</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((questionnaire) => (
            <tr key={questionnaire.id}>
              <td>{questionnaire.titre}</td>
              <td>{LIBELLE_STATUT[questionnaire.statut] ?? questionnaire.statut}</td>
              <td>
                {peutEditer && (
                  <Link href={`/questionnaires/${questionnaire.id}`}>Gérer</Link>
                )}
                {" "}
                {questionnaire.statut === "publie" && (
                  <Link href={`/questionnaires/${questionnaire.id}/repondre`}>
                    Répondre
                  </Link>
                )}
                {" "}
                {peutPiloter && (
                  <Link href={`/questionnaires/${questionnaire.id}/statistiques`}>
                    Statistiques
                  </Link>
                )}
                {peutSupprimer && " "}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {liste.length === 0 && <p>Aucun questionnaire pour l&apos;instant.</p>}
    </main>
  );
}
