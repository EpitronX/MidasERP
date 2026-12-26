import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { abonnements, clients } from "@/db/schema";

export const dynamic = "force-dynamic";

const LIBELLE_PALIER: Record<string, string> = {
  decouverte: "Découverte",
  essentiel: "Essentiel",
  pro: "Pro",
  custom: "Custom",
};

const LIBELLE_STATUT: Record<string, string> = {
  essai: "Essai",
  actif: "Actif",
  expire: "Expiré",
  annule: "Annulé",
};

export default async function ClientsPage() {
  const liste = await db
    .select({
      id: clients.id,
      nom: clients.nom,
      typeStructure: clients.typeStructure,
      email: clients.email,
      palier: abonnements.palier,
      statut: abonnements.statut,
    })
    .from(clients)
    .leftJoin(abonnements, eq(abonnements.clientId, clients.id));

  return (
    <main>
      <h1>Clients &amp; abonnements</h1>
      <Link href="/editeur/clients/nouveau">Nouveau client</Link>
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th>Type</th>
            <th>Palier</th>
            <th>Statut</th>
            <th>Email</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((client) => (
            <tr key={client.id}>
              <td>
                <Link href={`/editeur/clients/${client.id}`}>{client.nom}</Link>
              </td>
              <td>{client.typeStructure}</td>
              <td>
                {client.palier ? (
                  <span className="badge-palier">
                    {LIBELLE_PALIER[client.palier] ?? client.palier}
                  </span>
                ) : (
                  "—"
                )}
              </td>
              <td>
                {client.statut ? (
                  <span className={`badge-statut badge-statut--${client.statut}`}>
                    {LIBELLE_STATUT[client.statut] ?? client.statut}
                  </span>
                ) : (
                  "—"
                )}
              </td>
              <td>{client.email}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
