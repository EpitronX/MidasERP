import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { echeances } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function EcheancesPage() {
  const liste = await db
    .select()
    .from(echeances)
    .orderBy(desc(echeances.dateEcheance));

  return (
    <main>
      <h1>Échéances</h1>
      <Link href="/echeances/nouveau">Nouvelle échéance</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Libellé</th>
            <th scope="col">Date</th>
            <th scope="col">Montant</th>
            <th scope="col">Alerte</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((echeance) => (
            <tr key={echeance.id}>
              <td>
                <Link href={`/echeances/${echeance.id}`}>
                  {echeance.libelle}
                </Link>
              </td>
              <td>{echeance.dateEcheance}</td>
              <td>{echeance.montant} €</td>
              <td>{echeance.alerte ? "Oui" : "Non"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
