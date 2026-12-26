import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function EvenementsPage({
  searchParams,
}: {
  searchParams: Promise<{ archives?: string }>;
}) {
  const { archives } = await searchParams;
  const afficherArchives = archives === "1";

  const liste = await db
    .select()
    .from(evenements)
    .where(afficherArchives ? undefined : eq(evenements.archive, false))
    .orderBy(desc(evenements.date));

  return (
    <main>
      <h1>Événements</h1>
      <Link href="/evenements/nouveau">Nouvel événement</Link>
      {" · "}
      <Link href={afficherArchives ? "/evenements" : "/evenements?archives=1"}>
        {afficherArchives
          ? "Masquer les événements archivés"
          : "Voir aussi les événements archivés"}
      </Link>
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
              <td>
                <span className={`badge-statut badge-statut--${evenement.statut}`}>
                  {evenement.statut}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
