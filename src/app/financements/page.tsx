import Link from "next/link";
import { db } from "@/db";
import { financements } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function FinancementsPage() {
  const liste = await db.select().from(financements);

  return (
    <main>
      <h1>Financements</h1>
      <Link href="/financements/nouveau">Nouveau financement</Link>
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
