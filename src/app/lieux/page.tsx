import Link from "next/link";
import { db } from "@/db";
import { lieux } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function LieuxPage() {
  const liste = await db.select().from(lieux);

  return (
    <main>
      <h1>Lieux</h1>
      <Link href="/lieux/nouveau">Nouveau lieu</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Nom</th>
            <th scope="col">Ville</th>
            <th scope="col">Capacité</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((lieu) => (
            <tr key={lieu.id}>
              <td>
                <Link href={`/lieux/${lieu.id}`}>{lieu.nom}</Link>
              </td>
              <td>{lieu.ville}</td>
              <td>{lieu.capacite}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
