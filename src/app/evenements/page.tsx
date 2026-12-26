import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function EvenementsPage() {
  const liste = await db
    .select()
    .from(evenements)
    .orderBy(desc(evenements.date));

  return (
    <main>
      <h1>Événements</h1>
      <Link href="/evenements/nouveau">Nouvel événement</Link>
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th>Date</th>
            <th>Statut</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((evenement) => (
            <tr key={evenement.id}>
              <td>
                <Link href={`/evenements/${evenement.id}`}>
                  {evenement.nom}
                </Link>
              </td>
              <td>{evenement.date}</td>
              <td>{evenement.statut}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
