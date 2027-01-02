import { desc } from "drizzle-orm";
import { db } from "@/db";
import { bornesKiosque } from "@/db/schema-metier";
import BorneKiosqueForm from "./borne-kiosque-form";

export const dynamic = "force-dynamic";

export default async function BornesKiosquePage() {
  const liste = await db
    .select({
      id: bornesKiosque.id,
      nom: bornesKiosque.nom,
      actif: bornesKiosque.actif,
      autoriseAdhesion: bornesKiosque.autoriseAdhesion,
      autoriseEmargement: bornesKiosque.autoriseEmargement,
      autoriseBilletterie: bornesKiosque.autoriseBilletterie,
    })
    .from(bornesKiosque)
    .orderBy(desc(bornesKiosque.createdAt));

  return (
    <main>
      <h1>Bornes kiosque</h1>
      <p>
        Chaque borne a son propre code PIN, à entrer sur la vue publique
        plein écran <code>/borne/&lt;id&gt;</code> affichée sur la tablette.
        La session se verrouille automatiquement après 30 secondes
        d&apos;inactivité.
      </p>
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th>Adhésion</th>
            <th>Émargement</th>
            <th>Billetterie</th>
            <th>Actif</th>
            <th>URL</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((b) => (
            <tr key={b.id}>
              <td>{b.nom}</td>
              <td>{b.autoriseAdhesion ? "Oui" : "Non"}</td>
              <td>{b.autoriseEmargement ? "Oui" : "Non"}</td>
              <td>{b.autoriseBilletterie ? "Oui" : "Non"}</td>
              <td>{b.actif ? "Oui" : "Non"}</td>
              <td>
                <a href={`/borne/${b.id}`}>/borne/{b.id}</a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Nouvelle borne</h2>
      <BorneKiosqueForm />
    </main>
  );
}
