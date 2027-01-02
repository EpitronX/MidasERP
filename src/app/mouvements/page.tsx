import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { mouvements } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function MouvementsPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "mouvements", "lecture")) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "mouvements", "ecriture");

  const liste = await db
    .select()
    .from(mouvements)
    .orderBy(desc(mouvements.date));

  return (
    <main>
      <Panel
        cut
        title="Mouvements"
        actions={
          peutEcrire ? <Link href="/mouvements/nouveau">Nouveau mouvement</Link> : undefined
        }
      >
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Poste</th>
              <th>Sens</th>
              <th>Montant</th>
            </tr>
          </thead>
          <tbody>
            {liste.length === 0 && (
              <tr>
                <td colSpan={4}>Aucun mouvement pour le moment.</td>
              </tr>
            )}
            {liste.map((mouvement) => (
              <tr key={mouvement.id}>
                <td>
                  <Link href={`/mouvements/${mouvement.id}`}>
                    {mouvement.date}
                  </Link>
                </td>
                <td>{mouvement.poste}</td>
                <td>{mouvement.sens}</td>
                <td data-openreplay-obscured>{mouvement.montant} €</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
