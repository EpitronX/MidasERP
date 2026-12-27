import Link from "next/link";
import { db } from "@/db";
import { materiel } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function MaterielPage() {
  const liste = await db.select().from(materiel);

  return (
    <main>
      <h1>Matériel</h1>
      <Link href="/materiel/nouveau">Nouveau matériel</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Nom</th>
            <th scope="col">État</th>
            <th scope="col">Localisation</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((item) => (
            <tr key={item.id}>
              <td>
                <Link href={`/materiel/${item.id}`}>{item.nom}</Link>
              </td>
              <td>{item.etat}</td>
              <td>{item.localisation}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
