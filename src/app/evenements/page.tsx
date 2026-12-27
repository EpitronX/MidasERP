import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import VisiteGuidee from "@/components/visite-guidee";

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
      <h1 data-tour="titre">Événements</h1>
      <VisiteGuidee module="evenements" />
      <Link href="/evenements/nouveau" data-tour="nouveau">
        Nouvel événement
      </Link>
      {" · "}
      <Link
        href={afficherArchives ? "/evenements" : "/evenements?archives=1"}
        data-tour="archives"
      >
        {afficherArchives
          ? "Masquer les événements archivés"
          : "Voir aussi les événements archivés"}
      </Link>
      <table data-tour="liste">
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
