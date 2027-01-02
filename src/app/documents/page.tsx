import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { documents, evenements, artistes } from "@/db/schema-metier";
import { estAutorise, type Role } from "@/lib/autorisation";
import { verifierJetonSession } from "@/lib/auth";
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
  // Garde de rôle (défense en profondeur, même principe que /pilotage) :
  // la MATRICE est deny-by-default, `artiste`/`mc`/`pilotage` n'ont aucun
  // droit sur la table `documents`. Placée AVANT le gate module et toute
  // requête DB : un rôle non autorisé ne doit pas même appeler gedActive().
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  if (!session || !estAutorise(session.role as Role, "documents", "lecture")) {
    redirect("/");
  }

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
      {estAutorise(session.role as Role, "documents", "ecriture") && (
        <Link href="/documents/nouveau">Ajouter un document</Link>
      )}
      <table>
        <thead>
          <tr>
            <th>Nom</th>
            <th>Type</th>
            <th>Date</th>
            <th>Événement</th>
            <th>Artiste</th>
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
