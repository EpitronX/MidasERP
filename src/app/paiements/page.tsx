import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { paiements, evenements, artistes } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

export default async function PaiementsPage() {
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
      <table>
        <thead>
          <tr>
            <th scope="col">Événement</th>
            <th scope="col">Artiste</th>
            <th scope="col">Montant saisi</th>
            <th scope="col">Montant calculé</th>
            <th scope="col">Facture reçue</th>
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
              <td>{paiement.montantSaisi} €</td>
              <td>{paiement.montantCalcule} €</td>
              <td>{paiement.factureRecue ? "Oui" : "Non"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
