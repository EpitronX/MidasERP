import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import BoutonSuppression from "@/components/bouton-suppression";
import SignatureForm from "./signature-form";
import TamponBouton from "./tampon-bouton";

export const dynamic = "force-dynamic";

const LIBELLES_STATUT_SIGNATURE: Record<string, string> = {
  non_concerne: "Non concerné",
  brouillon: "Brouillon",
  envoye_signature: "Envoyé à la signature",
  signe: "Signé",
};

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [document] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, id))
    .limit(1);

  if (!document || document.retireLe) {
    notFound();
  }

  return (
    <main>
      <h1>{document.nom}</h1>
      <p>Type : {document.typeDocument}</p>
      <p>Date : {document.dateDocument ?? "—"}</p>
      {document.description && <p>{document.description}</p>}
      <p>
        Statut de signature :{" "}
        {LIBELLES_STATUT_SIGNATURE[document.statutSignature] ?? document.statutSignature}
      </p>
      <p>
        <a href={`/api/documents/${document.id}/fichier`}>
          Télécharger ({document.nomOriginal})
        </a>
      </p>
      {["contrat", "convention"].includes(document.typeDocument) && (
        <SignatureForm
          documentId={document.id}
          statutSignature={document.statutSignature}
        />
      )}
      {document.typeMime === "application/pdf" && (
        <TamponBouton documentId={document.id} />
      )}
      {document.tamponneLe && (
        <p>
          Copie tamponnée le{" "}
          {new Date(document.tamponneLe).toLocaleString("fr-FR")}.
        </p>
      )}
      <BoutonSuppression
        url={`/api/documents/${document.id}`}
        redirectionApres="/documents"
        libelle="Retirer"
        confirmation="Confirmez-vous le retrait de ce document ? Il reste archivé mais ne sera plus listé."
      />
    </main>
  );
}
