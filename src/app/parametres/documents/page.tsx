import { db } from "@/db";
import { parametresDocuments } from "@/db/schema-metier";
import DocumentsForm from "./documents-form";

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const [parametres] = await db.select().from(parametresDocuments).limit(1);

  return (
    <section aria-labelledby="documents-titre">
      <h2 id="documents-titre">Documents & numérotation</h2>
      <p>
        Personnalisation visuelle des documents émis (factures, reçus Cerfa)
        et compteurs de numérotation. Un compteur verrouillé ne peut plus
        être reculé ni dévérouillé une fois des documents émis.
      </p>
      <DocumentsForm parametres={parametres ?? null} />
    </section>
  );
}
