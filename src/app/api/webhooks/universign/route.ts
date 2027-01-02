import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import { publier, TACHES } from "@/lib/file-attente";
import { verifierWebhookUniversign } from "@/lib/universign-webhook";

// Appelé par Universign (serveur à serveur, cf. CHEMINS_PUBLICS),
// authentifié par la signature JWS de l'en-tête x-jws-signature plutôt que
// par une session utilisateur. Ne fait que vérifier la signature et publier
// une tâche (cf. src/lib/traiter-webhook-universign.ts, traitée par le
// worker pg-boss) : le téléchargement du PDF signé et son enregistrement
// sont trop lents pour la requête HTTP entrante, et d'éventuelles reprises
// après erreur sont gérées par pg-boss plutôt que par la re-livraison
// Universign. Ne traite que la fin de signature (state "completed") ; tout
// autre événement reçoit 200 sans action, pour qu'Universign ne le
// re-livre pas indéfiniment.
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

  let evenement: { payload?: { id?: string; state?: string } };
  try {
    evenement = JSON.parse(corpsBrut);
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const transactionId = evenement.payload?.id;
  if (!transactionId || evenement.payload?.state !== "completed") {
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

  await publier(TACHES.TRAITER_WEBHOOK_UNIVERSIGN, { transactionId });

  return NextResponse.json({ received: true });
}
