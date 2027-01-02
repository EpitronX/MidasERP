import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { financements } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function FinancementsPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "financements", "lecture")
  ) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "financements", "ecriture");

  const liste = await db.select().from(financements);

  return (
    <main>
      <h1>Financements</h1>
      {peutEcrire && <Link href="/financements/nouveau">Nouveau financement</Link>}
      <table>
        <thead>
          <tr>
            <th>Organisme</th>
            <th>Demandé</th>
            <th>Obtenu</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>
          {liste.length === 0 && (
            <tr>
              <td colSpan={4}>Aucun financement pour le moment.</td>
            </tr>
          )}
          {liste.map((financement) => (
            <tr key={financement.id}>
              <td>
                <Link href={`/financements/${financement.id}`}>
                  {financement.organisme}
                </Link>
              </td>
              <td data-openreplay-obscured>{financement.montantDemande} €</td>
              <td data-openreplay-obscured>{financement.montantObtenu} €</td>
              <td>{financement.statut}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
