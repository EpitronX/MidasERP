import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { campagnesProspection } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
import { Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ProspectionPage() {
  // Garde de rôle (défense en profondeur) : la prospection démarche des
  // tiers (salles, artistes). Placée AVANT toute requête.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (
    !session ||
    !estAutorise(session.role as Role, "campagnesProspection", "lecture")
  ) {
    redirect("/");
  }

  const peutEcrire = estAutorise(
    session.role as Role,
    "campagnesProspection",
    "ecriture",
  );

  const campagnes = await db.select().from(campagnesProspection);

  return (
    <main>
      <Panel
        cut
        title="Campagnes de prospection"
        actions={
          peutEcrire ? <Link href="/prospection/nouvelle">Nouvelle campagne</Link> : undefined
        }
      >
        <p>
          Recherche de salle, d&apos;artiste ou envoi groupé : créez une
          campagne puis ajoutez les destinataires à démarcher.
        </p>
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
            {campagnes.length === 0 && (
              <tr>
                <td colSpan={4}>Aucune campagne de prospection pour le moment.</td>
              </tr>
            )}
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
      </Panel>
    </main>
  );
}
