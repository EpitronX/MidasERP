import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { consentements, contacts } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function ConsentementsPage() {
  const liste = await db
    .select({
      id: consentements.id,
      type: consentements.type,
      accorde: consentements.accorde,
      date: consentements.date,
      contactNom: contacts.nom,
    })
    .from(consentements)
    .leftJoin(contacts, eq(consentements.contactId, contacts.id))
    .orderBy(desc(consentements.date));

  return (
    <main>
      <h1>Consentements</h1>
      <Link href="/consentements/nouveau">Nouveau consentement</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Contact</th>
            <th scope="col">Type</th>
            <th scope="col">Accordé</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((consentement) => (
            <tr key={consentement.id}>
              <td>
                <Link href={`/consentements/${consentement.id}`}>
                  {consentement.contactNom ?? "Contact supprimé"}
                </Link>
              </td>
              <td>{consentement.type}</td>
              <td>{consentement.accorde ? "Oui" : "Non"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
