import Link from "next/link";
import { db } from "@/db";
import { budget } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function BudgetPage() {
  const liste = await db.select().from(budget);

  return (
    <main>
      <h1>Budget</h1>
      <Link href="/budget/nouveau">Nouvelle ligne</Link>
      {liste.length === 0 ? (
        <p>
          Aucune ligne de budget enregistrée.{" "}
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
