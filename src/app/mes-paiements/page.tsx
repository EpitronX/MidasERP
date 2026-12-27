import { desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { paiements, evenements, utilisateurs } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Ligne = {
  id: string;
  montantSaisi: string | null;
  montantCalcule: string | null;
  factureRecue: boolean;
  dateVersement: string | null;
  evenementNom: string | null;
};

export default async function MesPaiementsPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  let liste: Ligne[] = [];

  if (session) {
    const [utilisateur] = await db
      .select({ artisteId: utilisateurs.artisteId })
      .from(utilisateurs)
      .where(eq(utilisateurs.id, session.userId))
      .limit(1);

    if (utilisateur?.artisteId) {
      liste = await db
        .select({
          id: paiements.id,
          montantSaisi: paiements.montantSaisi,
          montantCalcule: paiements.montantCalcule,
          factureRecue: paiements.factureRecue,
          dateVersement: paiements.dateVersement,
          evenementNom: evenements.nom,
        })
        .from(paiements)
        .leftJoin(evenements, eq(paiements.evenementId, evenements.id))
        .where(eq(paiements.artisteId, utilisateur.artisteId))
        .orderBy(desc(paiements.dateVersement));
    }
  }

  return (
    <main>
      <h1>Mes paiements</h1>
      <table>
        <thead>
          <tr>
            <th scope="col">Événement</th>
            <th scope="col">Montant</th>
            <th scope="col">Facture reçue</th>
            <th scope="col">Date de versement</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((paiement) => (
            <tr key={paiement.id}>
              <td>{paiement.evenementNom ?? "—"}</td>
              <td>{paiement.montantCalcule ?? paiement.montantSaisi ?? "—"}</td>
              <td>{paiement.factureRecue ? "Oui" : "Non"}</td>
              <td>{paiement.dateVersement ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {liste.length === 0 && <p>Aucun paiement pour l&apos;instant.</p>}
    </main>
  );
}
