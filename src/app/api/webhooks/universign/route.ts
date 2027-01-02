import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import { enregistrerEchec, estLimite } from "@/lib/limiteur";
import { publier, TACHES } from "@/lib/file-attente";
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

  // Le reste (statut de la transaction, téléchargement du PDF signé,
  // écriture et mise à jour de la ligne) se fait dans le worker pg-boss
  // (src/lib/traiter-webhook-universign.ts) : trop lent pour la requête
  // HTTP entrante, et les reprises en cas d'échec sont gérées par pg-boss
  // plutôt que par la re-livraison Universign.
  await publier(TACHES.TRAITER_WEBHOOK_UNIVERSIGN, { transactionId });

  return NextResponse.json({ received: true });
}
