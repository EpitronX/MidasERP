import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { abonnements, clients, deploiements } from "@/db/schema";
import ClientForm from "./client-form";

export const dynamic = "force-dynamic";

export default async function ClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [client] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, id))
    .limit(1);

  if (!client) {
    notFound();
  }

  const [abonnement] = await db
    .select()
    .from(abonnements)
    .where(eq(abonnements.clientId, id))
    .limit(1);

  const listeDeploiements = await db
    .select()
    .from(deploiements)
    .where(eq(deploiements.clientId, id));

  return (
    <main>
      <h1>{client.nom}</h1>
      <ClientForm client={client} abonnement={abonnement ?? null} />

      <h2>Déploiements</h2>
      {listeDeploiements.length === 0 ? (
        <p>Aucun déploiement enregistré pour ce client.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Sous-domaine</th>
              <th>Dernière vérification</th>
            </tr>
          </thead>
          <tbody>
            {listeDeploiements.map((deploiement) => (
              <tr key={deploiement.id}>
                <td>{deploiement.sousDomaine}</td>
                <td>
                  {deploiement.derniereVerification
                    ? new Date(deploiement.derniereVerification).toLocaleString(
                        "fr-FR",
                      )
                    : "jamais"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
