import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { cotisations, adherents, contacts } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function CotisationsPage() {
  const liste = await db
    .select({
      id: cotisations.id,
      annee: cotisations.annee,
      montant: cotisations.montant,
      datePaiement: cotisations.datePaiement,
      contactNom: contacts.nom,
    })
    .from(cotisations)
    .leftJoin(adherents, eq(cotisations.adherentId, adherents.id))
    .leftJoin(contacts, eq(adherents.contactId, contacts.id));

  return (
    <main>
      <h1>Cotisations</h1>
      <Link href="/cotisations/nouveau">Nouvelle cotisation</Link>
      <table>
        <thead>
          <tr>
            <th>Adhérent</th>
            <th>Année</th>
            <th>Montant</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((cotisation) => (
            <tr key={cotisation.id}>
              <td>
                <Link href={`/cotisations/${cotisation.id}`}>
                  {cotisation.contactNom ?? "Adhérent supprimé"}
                </Link>
              </td>
              <td>{cotisation.annee}</td>
              <td data-openreplay-obscured>{cotisation.montant} €</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
