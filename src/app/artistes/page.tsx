import Link from "next/link";
import { db } from "@/db";
import { artistes } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function ArtistesPage() {
  const liste = await db.select().from(artistes);

  return (
    <main>
      <h1>Artistes</h1>
      <Link href="/artistes/nouveau">Nouvel artiste</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Nom</th>
            <th scope="col">Statut social</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((artiste) => (
            <tr key={artiste.id}>
              <td>
                <Link href={`/artistes/${artiste.id}`}>{artiste.nom}</Link>
              </td>
              <td>{artiste.statutSocial}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
