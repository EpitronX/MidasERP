import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { demandesApprobation, parametresApprobation } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";
import DemandeApprobationActions from "./demande-approbation-actions";
import SeuilApprobationForm from "./seuil-approbation-form";

export const dynamic = "force-dynamic";

const LIBELLES_TYPE: Record<string, string> = {
  paiement: "Paiement",
  mouvement: "Mouvement",
  avoir_facture: "Avoir de facture",
};

const LIBELLES_STATUT: Record<string, string> = {
  en_attente: "En attente",
  approuvee: "Approuvée",
  rejetee: "Rejetée",
};

export default async function ApprobationsPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || session.role !== "administrateur") {
    redirect("/");
  }

  const [parametres] = await db.select().from(parametresApprobation).limit(1);
  const demandes = await db
    .select()
    .from(demandesApprobation)
    .orderBy(desc(demandesApprobation.createdAt))
    .limit(100);

  const enAttente = demandes.filter((d) => d.statut === "en_attente");
  const traitees = demandes.filter((d) => d.statut !== "en_attente");

  return (
    <main>
      <h1>Approbations</h1>
      <p>
        Validation managériale au-delà d&apos;un montant seuil, sur les
        paiements, les mouvements de trésorerie et les avoirs de facture.
      </p>

      <SeuilApprobationForm parametres={parametres ?? null} />

      <h2>En attente ({enAttente.length})</h2>
      {enAttente.length === 0 && <p>Aucune demande en attente.</p>}
      <table>
        <thead>
          <tr>
            <th>Type</th>
            <th>Montant</th>
            <th>Demandée le</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {enAttente.map((demande) => (
            <tr key={demande.id}>
              <td>{LIBELLES_TYPE[demande.typeEntite] ?? demande.typeEntite}</td>
              <td>{demande.montant} €</td>
              <td>{demande.createdAt.toISOString().slice(0, 10)}</td>
              <td>
                <DemandeApprobationActions demande={demande} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Historique</h2>
      <table>
        <thead>
          <tr>
            <th>Type</th>
            <th>Montant</th>
            <th>Statut</th>
            <th>Motif de refus</th>
          </tr>
        </thead>
        <tbody>
          {traitees.map((demande) => (
            <tr key={demande.id}>
              <td>{LIBELLES_TYPE[demande.typeEntite] ?? demande.typeEntite}</td>
              <td>{demande.montant} €</td>
              <td>{LIBELLES_STATUT[demande.statut] ?? demande.statut}</td>
              <td>{demande.motifRejet ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
