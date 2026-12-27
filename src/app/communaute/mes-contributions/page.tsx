import Link from "next/link";
import { cookies } from "next/headers";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contributionsCommunaute } from "@/db/schema";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

const LIBELLES_STATUT: Record<string, string> = {
  soumis: "En attente de modération",
  publie: "Publiée",
  rejete: "Rejetée",
  suspendu: "Suspendue",
};

export default async function MesContributionsPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session_communaute")?.value ?? "",
  );

  if (!session) {
    return (
      <main>
        <h1>Mes contributions</h1>
        <p>
          <Link href="/communaute/connexion">Connectez-vous</Link> pour voir
          vos contributions.
        </p>
      </main>
    );
  }

  const liste = await db
    .select()
    .from(contributionsCommunaute)
    .where(eq(contributionsCommunaute.contributeurId, session.userId))
    .orderBy(desc(contributionsCommunaute.createdAt));

  return (
    <main>
      <h1>Mes contributions</h1>
      <p>
        <Link href="/communaute/nouveau">Nouvelle contribution</Link>
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Titre</th>
            <th scope="col">Type</th>
            <th scope="col">Statut</th>
            <th scope="col">Vues</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((contribution) => (
            <tr key={contribution.id}>
              <td>
                <Link href={`/communaute/${contribution.id}`}>
                  {contribution.titre}
                </Link>
              </td>
              <td>{contribution.type}</td>
              <td>{LIBELLES_STATUT[contribution.statut] ?? contribution.statut}</td>
              <td>{contribution.vues}</td>
            </tr>
          ))}
          {liste.length === 0 && (
            <tr>
              <td colSpan={4}>Aucune contribution pour l&apos;instant.</td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  );
}
