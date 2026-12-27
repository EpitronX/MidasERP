import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { activiteHebdomadaire, clients } from "@/db/schema";
import { SEUIL_BAISSE_ADOPTION } from "@/lib/sante";

export const dynamic = "force-dynamic";

export default async function SantePage() {
  const lignes = await db
    .select({
      clientId: activiteHebdomadaire.clientId,
      clientNom: clients.nom,
      semaine: activiteHebdomadaire.semaine,
      nbEnregistrementsCrees: activiteHebdomadaire.nbEnregistrementsCrees,
      score: activiteHebdomadaire.score,
    })
    .from(activiteHebdomadaire)
    .innerJoin(clients, eq(clients.id, activiteHebdomadaire.clientId))
    .orderBy(desc(activiteHebdomadaire.semaine));

  const parClient = new Map<string, (typeof lignes)[number]>();
  for (const ligne of lignes) {
    if (!parClient.has(ligne.clientId)) {
      parClient.set(ligne.clientId, ligne);
    }
  }
  const dernierScoreParClient = [...parClient.values()].sort(
    (a, b) => a.score - b.score,
  );

  return (
    <main>
      <h1>Santé client (Health Score)</h1>
      <p>
        Activité hebdomadaire remontée par chaque conteneur client, comparée
        à sa propre moyenne des semaines précédentes. Un score sous{" "}
        {SEUIL_BAISSE_ADOPTION} signale une baisse d&apos;adoption à
        surveiller.
      </p>
      <table>
        <thead>
          <tr>
            <th>Client</th>
            <th>Semaine</th>
            <th>Enregistrements créés</th>
            <th>Score</th>
          </tr>
        </thead>
        <tbody>
          {dernierScoreParClient.map((ligne) => (
            <tr
              key={ligne.clientId}
              className={
                ligne.score < SEUIL_BAISSE_ADOPTION ? "sante__ligne-baisse" : undefined
              }
            >
              <td>{ligne.clientNom}</td>
              <td>{new Date(ligne.semaine).toLocaleDateString("fr-FR")}</td>
              <td>{ligne.nbEnregistrementsCrees}</td>
              <td>
                {ligne.score}
                {ligne.score < SEUIL_BAISSE_ADOPTION && " ⚠︎ en baisse"}
              </td>
            </tr>
          ))}
          {dernierScoreParClient.length === 0 && (
            <tr>
              <td colSpan={4}>Aucune remontée d&apos;activité pour le moment.</td>
            </tr>
          )}
        </tbody>
      </table>
    </main>
  );
}
