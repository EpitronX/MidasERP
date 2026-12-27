import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { paiements, evenements, artistes } from "@/db/schema-metier";
import VisiteGuidee from "@/components/visite-guidee";
import Infobulle from "@/components/infobulle";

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
      <h1 data-tour="titre">Paiements</h1>
      <VisiteGuidee module="paiements" />
      <Link href="/paiements/nouveau" data-tour="nouveau">
        Nouveau paiement
      </Link>
      <table>
        <thead>
          <tr>
            <th>Événement</th>
            <th>Artiste</th>
            <th>
              Montant saisi
              <Infobulle texte="Montant tel que saisi manuellement par l'équipe, avant tout recalcul." />
            </th>
            <th>
              Montant calculé
              <Infobulle texte="Montant recalculé automatiquement par l'application (ex. pourcentage de recette) : peut différer du montant saisi, à vérifier en cas d'écart." />
            </th>
            <th data-tour="colonne-facture">Facture reçue</th>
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
