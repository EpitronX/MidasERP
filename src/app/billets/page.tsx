import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { billets, evenements, contacts } from "@/db/schema-metier";
import VisiteGuidee from "@/components/visite-guidee";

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
      <h1 data-tour="titre">Billets</h1>
      <VisiteGuidee module="billets" />
      <Link href="/billets/nouveau" data-tour="nouveau">
        Nouveau billet
      </Link>
      <table data-tour="liste">
        <thead>
          <tr>
            <th>Événement</th>
            <th>Contact</th>
            <th>Prix</th>
            <th>Source</th>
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
