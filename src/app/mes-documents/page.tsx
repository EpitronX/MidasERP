import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/db";
import { documents, utilisateurs } from "@/db/schema-metier";
import { verifierJetonSession } from "@/lib/auth";
import { gedActive } from "@/lib/ged-activation";

export const dynamic = "force-dynamic";

const LIBELLES_TYPE: Record<string, string> = {
  contrat: "Contrat",
  attestation: "Attestation",
};

export default async function MesDocumentsPage() {
  const magasinCookies = await cookies();
  const session = verifierJetonSession(
    magasinCookies.get("session")?.value ?? "",
  );

  const active = await gedActive();
  type Ligne = { id: string; nom: string; typeDocument: string; dateDocument: string | null };
  let liste: Ligne[] = [];

  if (session && active) {
    const [utilisateur] = await db
      .select({ artisteId: utilisateurs.artisteId })
      .from(utilisateurs)
      .where(eq(utilisateurs.id, session.userId))
      .limit(1);

    if (utilisateur?.artisteId) {
      liste = await db
        .select({
          id: documents.id,
          nom: documents.nom,
          typeDocument: documents.typeDocument,
          dateDocument: documents.dateDocument,
        })
        .from(documents)
        .where(
          and(
            eq(documents.artisteId, utilisateur.artisteId),
            inArray(documents.typeDocument, ["contrat", "attestation"]),
            isNull(documents.retireLe),
          ),
        )
        .orderBy(desc(documents.dateDocument));
    }
  }

  return (
    <main>
      <h1>Mes documents</h1>
      {!active && (
        <p>La GED n&apos;est pas activée pour cette association.</p>
      )}
      <table>
        <thead>
          <tr>
            <th scope="col">Nom</th>
            <th scope="col">Type</th>
            <th scope="col">Date</th>
          </tr>
        </thead>
        <tbody>
          {liste.map((document) => (
            <tr key={document.id}>
              <td>
                <a href={`/api/documents/${document.id}/fichier`}>{document.nom}</a>
              </td>
              <td>{LIBELLES_TYPE[document.typeDocument] ?? document.typeDocument}</td>
              <td>{document.dateDocument ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {active && liste.length === 0 && <p>Aucun document pour l&apos;instant.</p>}
    </main>
  );
}
