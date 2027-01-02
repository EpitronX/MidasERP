import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts, dons } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DonsPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "dons", "lecture")) {
    redirect("/");
  }

  const peutEcrire = estAutorise(session.role as Role, "dons", "ecriture");

  const liste = await db
    .select({
      id: dons.id,
      montant: dons.montant,
      dateDon: dons.dateDon,
      donateurNom: contacts.nom,
    })
    .from(dons)
    .leftJoin(contacts, eq(dons.donateurId, contacts.id))
    .orderBy(desc(dons.dateDon));

  return (
    <main>
      <h1>Dons</h1>
      {peutEcrire && <Link href="/dons/nouveau">Nouveau don</Link>}
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Donateur</th>
            <th>Montant</th>
          </tr>
        </thead>
        <tbody>
          {liste.length === 0 && (
            <tr>
              <td colSpan={3}>Aucun don pour le moment.</td>
            </tr>
          )}
          {liste.map((don) => (
            <tr key={don.id}>
              <td>{don.dateDon}</td>
              <td>{don.donateurNom ?? "Anonyme"}</td>
              <td>{don.montant} €</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
