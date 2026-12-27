import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { factures, contacts } from "@/db/schema-metier";

export const dynamic = "force-dynamic";

const LIBELLES_STATUT: Record<string, string> = {
  brouillon: "Brouillon",
  validee: "Validée",
  avoir: "Avoir",
};

export default async function FacturesPage() {
  const liste = await db
    .select({
      id: factures.id,
      numero: factures.numero,
      statut: factures.statut,
      montantTtc: factures.montantTtc,
      dateEmission: factures.dateEmission,
      contactNom: contacts.nom,
    })
    .from(factures)
    .leftJoin(contacts, eq(factures.contactId, contacts.id))
    .orderBy(desc(factures.createdAt));

  return (
    <main>
      <h1>Factures</h1>
      <p>
        <Link href="/factures/nouveau">Nouvelle facture</Link>
        {" · "}
        <Link href="/factures/parametres">Paramètres de facturation</Link>
      </p>
      <table>
        <thead>
          <tr>
            <th>Numéro</th>
            <th>Statut</th>
            <th>Destinataire</th>
            <th>Montant TTC</th>
            <th>Date d&apos;émission</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((facture) => (
            <tr key={facture.id}>
              <td>
                <Link href={`/factures/${facture.id}`}>
                  {facture.numero ?? "Brouillon"}
                </Link>
              </td>
              <td>{LIBELLES_STATUT[facture.statut] ?? facture.statut}</td>
              <td>{facture.contactNom ?? "—"}</td>
              <td>{facture.montantTtc ? `${facture.montantTtc} €` : "—"}</td>
              <td>{facture.dateEmission ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {liste.length === 0 && <p>Aucune facture pour l&apos;instant.</p>}
    </main>
  );
}
