import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { echeances } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function EcheancesPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "echeances", "lecture")) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "echeances", "ecriture");

  const liste = await db
    .select()
    .from(echeances)
    .orderBy(desc(echeances.dateEcheance));

  return (
    <main>
      <Panel
        cut
        title="Échéances"
        actions={
          peutEcrire ? <Link href="/echeances/nouveau">Nouvelle échéance</Link> : undefined
        }
      >
        <table>
          <thead>
            <tr>
              <th>Libellé</th>
              <th>Date</th>
              <th>Montant</th>
              <th>Alerte</th>
            </tr>
          </thead>
          <tbody>
            {liste.length === 0 && (
              <tr>
                <td colSpan={4}>Aucune échéance pour le moment.</td>
              </tr>
            )}
            {liste.map((echeance) => (
              <tr key={echeance.id}>
                <td>
                  <Link href={`/echeances/${echeance.id}`}>
                    {echeance.libelle}
                  </Link>
                </td>
                <td>{echeance.dateEcheance}</td>
                <td data-openreplay-obscured>{echeance.montant} €</td>
                <td>{echeance.alerte ? "Oui" : "Non"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </main>
  );
}
