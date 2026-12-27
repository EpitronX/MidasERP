import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { billets, evenements, contacts } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function BilletsPage() {
  const liste = await db
    .select({
      id: billets.id,
      prix: billets.prix,
      dateAchat: billets.dateAchat,
      source: billets.source,
      evenementNom: evenements.nom,
      contactNom: contacts.nom,
    })
    .from(billets)
    .leftJoin(evenements, eq(billets.evenementId, evenements.id))
    .leftJoin(contacts, eq(billets.contactId, contacts.id))
    .orderBy(desc(billets.dateAchat));

  return (
    <main>
      <h1>Billets</h1>
      <Link href="/billets/nouveau">Nouveau billet</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Événement</th>
            <th scope="col">Contact</th>
            <th scope="col">Prix</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((billet) => (
            <tr key={billet.id}>
              <td>
                <Link href={`/billets/${billet.id}`}>
                  {billet.evenementNom ?? "Événement supprimé"}
                </Link>
              </td>
              <td>{billet.contactNom ?? "—"}</td>
              <td>{billet.prix} €</td>
              <td>{billet.source}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
