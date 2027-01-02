import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import { SEAU_DOCUMENTS } from "@/lib/documents-stockage";
import { enregistrerObjet, supprimerObjet } from "@/lib/stockage-s3";
import { telechargerDocumentSigne, obtenirStatutTransaction } from "@/lib/universign";

// Traitement différé d'une transaction Universign terminée : appelé par le
// worker pg-boss (src/scripts/worker.ts), après que la route webhook a
// vérifié la signature et accusé réception. Téléchargement du PDF signé
// et enregistrement peuvent prendre plusieurs secondes (appel réseau
// Universign + écriture S3) : décorrélés de la requête HTTP entrante pour
// qu'Universign ne retransmette jamais faute de délai de réponse.
export async function traiterWebhookUniversign(transactionId: string): Promise<void> {
  const [document] = await db
    .select()
    .from(documents)
    .where(eq(documents.signaturePrestataireId, transactionId))
    .limit(1);

  // Transaction inconnue (autre intégration sur le même compte Universign,
  // ou document déjà traité) : rien à faire.
  if (!document || document.statutSignature === "signe") {
    return;
  }

  const transaction = await obtenirStatutTransaction(transactionId);
  if (!transaction.documentId) {
    throw new Error(`Document introuvable sur la transaction ${transactionId}`);
  }

  const fichierSigne = await telechargerDocumentSigne(transactionId, transaction.documentId);

  const nomFichier = `${randomUUID()}.pdf`;
  await enregistrerObjet(SEAU_DOCUMENTS, nomFichier, Buffer.from(fichierSigne), "application/pdf");

  try {
    await db
      .update(documents)
      .set({
        cheminFichier: nomFichier,
        typeMime: "application/pdf",
        tailleOctets: fichierSigne.byteLength,
        statutSignature: "signe",
        // Référence informative uniquement : cheminFichier ci-dessus reste
        // la seule source de vérité servie par GET /api/documents/[id]/fichier.
        signatureFichierUrl: `${
          process.env.UNIVERSIGN_API_URL || "https://api.universign.com/v1"
        }/archives/${transactionId}/documents/${transaction.documentId}/download`,
        misAJourLe: new Date(),
      })
      .where(eq(documents.id, document.id));
  } catch (erreur) {
    await supprimerObjet(SEAU_DOCUMENTS, nomFichier).catch(() => {});
    throw erreur;
  }
}
