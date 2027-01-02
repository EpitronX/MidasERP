import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { budget } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function BudgetPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default ; placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "budget", "lecture")) {
    redirect("/");
  }

  const liste = await db.select().from(budget);

  return (
    <main>
      <h1>Budget</h1>
      <Link href="/budget/nouveau">Nouvelle ligne</Link>
      {liste.length === 0 ? (
        <p>
          Aucun budget pour le moment{" "}
          <Link href="/budget/nouveau">Créer une ligne</Link>
        </p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Année</th>
              <th>Poste</th>
              <th>Sens</th>
              <th>Montant prévu</th>
            </tr>
          </thead>
          <tbody>
            {liste.map((ligne) => (
              <tr key={ligne.id}>
                <td>{ligne.annee}</td>
                <td>
                  <Link href={`/budget/${ligne.id}`}>{ligne.poste}</Link>
                </td>
                <td>{ligne.sens}</td>
                <td data-openreplay-obscured>{ligne.montantPrevu} €</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
