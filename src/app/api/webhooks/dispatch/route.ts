import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { traiterLivraisonsWebhook } from "@/lib/webhooks";

function secretAttendu() {
  const valeur = process.env.WEBHOOKS_DISPATCH_SECRET;
  if (!valeur) {
    throw new Error("WEBHOOKS_DISPATCH_SECRET n'est pas défini");
  }
  return valeur;
}

function secretValide(request: NextRequest): boolean {
  const recu = request.headers.get("x-webhooks-dispatch-secret");
  if (!recu) return false;

  const attendu = Buffer.from(secretAttendu());
  const fourni = Buffer.from(recu);
  return (
    fourni.length === attendu.length && timingSafeEqual(fourni, attendu)
  );
}

// Appelé par un cron externe (ex: cron-job.org, ou cron du conteneur),
// toutes les minutes. Traite la file de réessai des webhooks sortants
// (src/lib/webhooks.ts) : aucune session utilisateur, authentifié par
// secret partagé transmis dans un en-tête.
export async function POST(request: NextRequest) {
  if (!secretValide(request)) {
    return NextResponse.json({ error: "Secret invalide" }, { status: 401 });
  }

  const resultat = await traiterLivraisonsWebhook();
  return NextResponse.json(resultat);
}
