import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { mouvements } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function MouvementsPage() {
  const liste = await db
    .select()
    .from(mouvements)
    .orderBy(desc(mouvements.date));

  return (
    <main>
      <h1>Mouvements</h1>
      <Link href="/mouvements/nouveau">Nouveau mouvement</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Poste</th>
            <th scope="col">Sens</th>
            <th scope="col">Montant</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((mouvement) => (
            <tr key={mouvement.id}>
              <td>
                <Link href={`/mouvements/${mouvement.id}`}>
                  {mouvement.date}
                </Link>
              </td>
              <td>{mouvement.poste}</td>
              <td>{mouvement.sens}</td>
              <td>{mouvement.montant} €</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
