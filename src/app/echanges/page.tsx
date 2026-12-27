import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { echanges, contacts } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function EchangesPage() {
  const liste = await db
    .select({
      id: echanges.id,
      date: echanges.date,
      canal: echanges.canal,
      resume: echanges.resume,
      contactNom: contacts.nom,
    })
    .from(echanges)
    .leftJoin(contacts, eq(echanges.contactId, contacts.id))
    .orderBy(desc(echanges.date));

  return (
    <main>
      <h1>Échanges</h1>
      <Link href="/echanges/nouveau">Nouvel échange</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Contact</th>
            <th scope="col">Canal</th>
            <th scope="col">Résumé</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((echange) => (
            <tr key={echange.id}>
              <td>
                <Link href={`/echanges/${echange.id}`}>
                  {echange.contactNom ?? "Contact supprimé"}
                </Link>
              </td>
              <td>{echange.canal}</td>
              <td>{echange.resume}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
