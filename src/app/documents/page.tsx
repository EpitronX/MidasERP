import Link from "next/link";
import { desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { documents, evenements, artistes } from "@/db/schema-metier";
import { gedActive } from "@/lib/ged-activation";

export const dynamic = "force-dynamic";

const LIBELLES_TYPE: Record<string, string> = {
  facture: "Facture",
  attestation: "Attestation",
  contrat: "Contrat",
  convention: "Convention",
  releve_bancaire: "Relevé bancaire",
  correspondance: "Correspondance",
  justificatif: "Justificatif",
  autre: "Autre",
};

export default async function DocumentsPage() {
  const active = await gedActive();

  if (!active) {
    return (
      <main>
        <h1>Documents</h1>
        <p>
          La GED (gestion électronique de documents) est réservée aux paliers
          Pro et Custom.
        </p>
      </main>
    );
  }

  const liste = await db
    .select({
      id: documents.id,
      nom: documents.nom,
      typeDocument: documents.typeDocument,
      dateDocument: documents.dateDocument,
      evenementNom: evenements.nom,
      artisteNom: artistes.nom,
    })
    .from(documents)
    .leftJoin(evenements, eq(documents.evenementId, evenements.id))
    .leftJoin(artistes, eq(documents.artisteId, artistes.id))
    .where(isNull(documents.retireLe))
    .orderBy(desc(documents.dateDocument), desc(documents.createdAt));

  return (
    <main>
      <h1>Documents</h1>
      <Link href="/documents/nouveau">Ajouter un document</Link>
      <table>
        <thead>
          <tr>
            <th scope="col">Nom</th>
            <th scope="col">Type</th>
            <th scope="col">Date</th>
            <th scope="col">Événement</th>
            <th scope="col">Artiste</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((document) => (
            <tr key={document.id}>
              <td>
                <Link href={`/documents/${document.id}`}>{document.nom}</Link>
              </td>
              <td>{LIBELLES_TYPE[document.typeDocument] ?? document.typeDocument}</td>
              <td>{document.dateDocument ?? "—"}</td>
              <td>{document.evenementNom ?? "—"}</td>
              <td>{document.artisteNom ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {liste.length === 0 && <p>Aucun document pour l&apos;instant.</p>}
    </main>
  );
}
