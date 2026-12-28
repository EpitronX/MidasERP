import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import { ecrireDocument, supprimerDocument } from "@/lib/documents-stockage";
import { telechargerDocumentSigne, obtenirStatutTransaction } from "@/lib/universign";
import { verifierWebhookUniversign } from "@/lib/universign-webhook";

const webhookUniversignSchema = z.object({
  payload: z
    .object({
      id: z.string().min(1).optional(),
      state: z.string().min(1).optional(),
    })
    .optional(),
});

// Appelé par Universign (serveur à serveur, cf. CHEMINS_PUBLICS),
// authentifié par la signature JWS de l'en-tête x-jws-signature plutôt que
// par une session utilisateur. Ne traite que la fin de signature
// (state "completed") ; tout autre événement reçoit 200 sans action, pour
// qu'Universign ne le re-livre pas indéfiniment.
export async function POST(request: NextRequest) {
  const corpsBrut = await request.text();
  const entete = request.headers.get("x-jws-signature");

  let authentique: boolean;
  try {
    authentique = await verifierWebhookUniversign(corpsBrut, entete);
  } catch {
    authentique = false;
  }
  if (!authentique) {
    return NextResponse.json({ error: "Signature webhook invalide" }, { status: 400 });
  }

  let evenementBrut: unknown;
  try {
    evenementBrut = JSON.parse(corpsBrut);
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const validation = webhookUniversignSchema.safeParse(evenementBrut);
  if (!validation.success) {
    return NextResponse.json({ error: "Payload webhook invalide" }, { status: 400 });
  }

  const transactionId = validation.data.payload?.id;
  if (!transactionId || validation.data.payload?.state !== "completed") {
    return NextResponse.json({ received: true });
  }

  const [document] = await db
    .select()
    .from(documents)
    .where(eq(documents.signaturePrestataireId, transactionId))
    .limit(1);

  // Transaction inconnue ici (autre intégration sur le même compte
  // Universign, ou document déjà traité) : on accuse réception sans agir.
  if (!document || document.statutSignature === "signe") {
    return NextResponse.json({ received: true });
  }

  const transaction = await obtenirStatutTransaction(transactionId);
  if (!transaction.documentId) {
    return NextResponse.json({ error: "Document introuvable sur la transaction" }, { status: 502 });
  }

  const fichierSigne = await telechargerDocumentSigne(transactionId, transaction.documentId);

  const nomFichier = `${randomUUID()}.pdf`;
  await ecrireDocument(nomFichier, fichierSigne);

  // Le fichier signé est déjà sur disque à ce stade : si la mise à jour de
  // la ligne échoue, on supprime le fichier orphelin plutôt que de laisser
  // une incohérence (la ligne continue de pointer vers l'ancien fichier,
  // Universign re-livrera cet événement tant qu'il n'est pas traité).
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
    await supprimerDocument(nomFichier);
    throw erreur;
  }

  return NextResponse.json({ received: true });
}
