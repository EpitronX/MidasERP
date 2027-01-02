import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { paiements, evenements, artistes } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function PaiementsPage() {
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default, `artiste`/`mc` n'ont aucun droit sur
  // la table `paiements`. Placée AVANT toute requête DB.
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "paiements", "lecture")) {
    redirect("/");
  }

  const liste = await db
    .select({
      id: paiements.id,
      montantSaisi: paiements.montantSaisi,
      montantCalcule: paiements.montantCalcule,
      factureRecue: paiements.factureRecue,
      evenementNom: evenements.nom,
      artisteNom: artistes.nom,
    })
    .from(paiements)
    .leftJoin(evenements, eq(paiements.evenementId, evenements.id))
    .leftJoin(artistes, eq(paiements.artisteId, artistes.id));

  return (
    <main>
      <h1>Paiements</h1>
      <Link href="/paiements/nouveau">Nouveau paiement</Link>
      {liste.length === 0 ? (
        <p>
          Aucun paiement pour le moment{" "}
          <Link href="/paiements/nouveau">Créer un paiement</Link>
        </p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Événement</th>
              <th>Artiste</th>
              <th>Montant saisi</th>
              <th>Montant calculé</th>
              <th>Facture reçue</th>
            </tr>
          </thead>
          <tbody>
            {liste.map((paiement) => (
              <tr key={paiement.id}>
                <td>
                  <Link href={`/paiements/${paiement.id}`}>
                    {paiement.evenementNom ?? "—"}
                  </Link>
                </td>
                <td>{paiement.artisteNom ?? "—"}</td>
                <td data-openreplay-obscured>{paiement.montantSaisi} €</td>
                <td data-openreplay-obscured>{paiement.montantCalcule} €</td>
                <td>{paiement.factureRecue ? "Oui" : "Non"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
