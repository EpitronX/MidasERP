import Link from "next/link";
import { db } from "@/db";
import { campagnesProspection } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function ProspectionPage() {
  const campagnes = await db.select().from(campagnesProspection);

  return (
    <main>
      <h1>Campagnes de prospection</h1>
      <p>
        Recherche de salle, d&apos;artiste ou envoi groupé : créez une
        campagne puis ajoutez les destinataires à démarcher.
      </p>
      <Link href="/prospection/nouvelle">Nouvelle campagne</Link>
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th>Canal</th>
            <th>Statut</th>
            <th>Relance par défaut</th>
          </tr>
        </thead>
        <tbody>
          {campagnes.map((campagne) => (
            <tr key={campagne.id}>
              <td>
                <Link href={`/prospection/${campagne.id}`}>{campagne.nom}</Link>
              </td>
              <td>{campagne.canal}</td>
              <td>{campagne.statut}</td>
              <td>{campagne.delaiRelanceJours} jours</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
