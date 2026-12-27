import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts, dons } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function DonsPage() {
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
      <Link href="/dons/nouveau">Nouveau don</Link>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Donateur</th>
            <th>Montant</th>
          </tr>
        </thead>
        <tbody>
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
