import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adherents, contacts } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function AdherentsPage() {
  const liste = await db
    .select({
      id: adherents.id,
      dateAdhesion: adherents.dateAdhesion,
      alerte: adherents.alerte,
      contactNom: contacts.nom,
    })
    .from(adherents)
    .leftJoin(contacts, eq(adherents.contactId, contacts.id));

  return (
    <main>
      <h1>Adhérents</h1>
      <Link href="/adherents/nouveau">Nouvel adhérent</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Contact</th>
            <th scope="col">Date d&apos;adhésion</th>
            <th scope="col">Alerte</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((adherent) => (
            <tr key={adherent.id}>
              <td>
                <Link href={`/adherents/${adherent.id}`}>
                  {adherent.contactNom ?? "Contact supprimé"}
                </Link>
              </td>
              <td>{adherent.dateAdhesion}</td>
              <td>{adherent.alerte ? "Oui" : "Non"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
