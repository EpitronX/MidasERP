import { desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import {
  evenements,
  evenementsArtistes,
  utilisateurs,
} from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MesEvenementsPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  let liste: { id: string; nom: string; date: string; statut: string }[] = [];

  if (session) {
    const [utilisateur] = await db
      .select({ artisteId: utilisateurs.artisteId })
      .from(utilisateurs)
      .where(eq(utilisateurs.id, session.userId))
      .limit(1);

    if (utilisateur?.artisteId) {
      liste = await db
        .select({
          id: evenements.id,
          nom: evenements.nom,
          date: evenements.date,
          statut: evenements.statut,
        })
        .from(evenementsArtistes)
        .innerJoin(evenements, eq(evenementsArtistes.evenementId, evenements.id))
        .where(eq(evenementsArtistes.artisteId, utilisateur.artisteId))
        .orderBy(desc(evenements.date));
    }
  }

  return (
    <main>
      <h1>Mes dates</h1>
      <table>
        <thead>
          <tr>
            <th scope="col">Événement</th>
            <th scope="col">Date</th>
            <th scope="col">Statut</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((evenement) => (
            <tr key={evenement.id}>
              <td>{evenement.nom}</td>
              <td>{evenement.date}</td>
              <td>{evenement.statut}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {liste.length === 0 && <p>Aucune date pour l&apos;instant.</p>}
    </main>
  );
}
