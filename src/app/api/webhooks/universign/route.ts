import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import { ecrireDocument, supprimerDocument } from "@/lib/documents-stockage";
import { enregistrerEchec, estLimite } from "@/lib/limiteur";
import {
  obtenirStatutTransaction,
  telechargerDocumentSigne,
} from "@/lib/universign";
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
//
// Borne de corps : un webhook Universign est un petit JSON d'événement —
// 64 Ko largement suffisent. Le refus se fait en deux temps (pattern
// contacts/import/route.ts) : content-length annoncé refusé AVANT toute
// lecture, puis taille réelle mesurée après lecture pour les clients qui
// mentent sur l'en-tête.
//
// Débit (P1-C13) : le chemin est public (CHEMINS_PUBLICS, ni session ni
// RBAC), donc un limiteur par adresse réseau protège à la fois la lecture
// du corps et l'appel sortant JWKS déclenché par un en-tête forgé. Le
// compteur n'augmente qu'à signature invalide : une livraison légitime
// d'Universign ne consomme aucun crédit, un anonyme qui forge
// x-jws-signature est refusé (429) après 5 tentatives / 15 min / IP.
const TAILLE_MAX_CORPS_OCTETS = 64 * 1024;

export async function POST(request: NextRequest) {
  // Rate-limit avant toute lecture du corps ou appel réseau (même extraction
  // d'adresse que src/app/api/brevo/reserver-envoi/route.ts).
  const source =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "inconnu";
  const cleLimiteur = `webhooks:universign:${source}`;
  if (await estLimite(cleLimiteur)) {
    return NextResponse.json(
      { error: "Trop de requêtes, réessayez plus tard." },
      { status: 429 },
    );
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > TAILLE_MAX_CORPS_OCTETS) {
    return NextResponse.json(
      { error: "Corps de requête trop volumineux" },
      { status: 413 },
    );
  }

  const corpsBrut = await request.text();
  if (Buffer.byteLength(corpsBrut, "utf8") > TAILLE_MAX_CORPS_OCTETS) {
    return NextResponse.json(
      { error: "Corps de requête trop volumineux" },
      { status: 413 },
    );
  }
  const entete = request.headers.get("x-jws-signature");

  let authentique: boolean;
  try {
    authentique = await verifierWebhookUniversign(corpsBrut, entete);
  } catch {
    authentique = false;
  }
  if (!authentique) {
    // Compteur du rate-limit : seul un échec de signature consomme un crédit.
    await enregistrerEchec(cleLimiteur);
    return NextResponse.json(
      { error: "Signature webhook invalide" },
      { status: 400 },
    );
  }

  let evenementBrut: unknown;
  try {
    evenementBrut = JSON.parse(corpsBrut);
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const validation = webhookUniversignSchema.safeParse(evenementBrut);
  if (!validation.success) {
    return NextResponse.json(
      { error: "Payload webhook invalide" },
      { status: 400 },
    );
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

  // Les deux appels vers le prestataire peuvent échouer avec un message
  // d'erreur contenant le corps de sa réponse (cf. universign.ts) : on le
  // absorbe ici et on répond un 502 générique, sans jamais rétropropager
  // error.message du prestataire.
  let transaction: Awaited<ReturnType<typeof obtenirStatutTransaction>>;
  try {
    transaction = await obtenirStatutTransaction(transactionId);
  } catch {
    return NextResponse.json(
      { error: "Statut de transaction indisponible" },
      { status: 502 },
    );
  }
  if (!transaction.documentId) {
    return NextResponse.json(
      { error: "Document introuvable sur la transaction" },
      { status: 502 },
    );
  }

  let fichierSigne: Buffer;
  try {
    fichierSigne = await telechargerDocumentSigne(
      transactionId,
      transaction.documentId,
    );
  } catch {
    return NextResponse.json(
      { error: "Téléchargement du document signé indisponible" },
      { status: 502 },
    );
  }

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
  } catch {
    await supprimerDocument(nomFichier);
    // Jamais de throw : on répond un JSON 500 conforme (cf. convention
    // { error }) après avoir retiré le fichier orphelin.
    return NextResponse.json(
      { error: "Enregistrement du document signé impossible" },
      { status: 500 },
    );
  }

  return NextResponse.json({ received: true });
}
