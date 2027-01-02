import { type NextRequest, NextResponse } from "next/server";
import { secretDispatchValide, traiterLivraisonsWebhook } from "@/lib/webhooks";

// Dispatch HTTP de la file des webhooks sortants (Phase 1, P1.11), pour un
// cron externe. Sans session (CHEMINS_PUBLICS dans src/proxy.ts) :
// authentifie par le secret partage WEBHOOKS_DISPATCH_SECRET. Le conteneur
// "cron" utilise plutot le script direct src/scripts/dispatcher-webhooks.ts.
export async function POST(request: NextRequest) {
  const attendu = process.env.WEBHOOKS_DISPATCH_SECRET;
  if (!attendu) {
    return NextResponse.json({ error: "Dispatch non configure" }, { status: 503 });
  }

  const recu = request.headers.get("x-webhooks-dispatch-secret");
  if (!secretDispatchValide(recu, attendu)) {
    return NextResponse.json({ error: "Secret invalide" }, { status: 401 });
  }

  const resultat = await traiterLivraisonsWebhook();
  return NextResponse.json(resultat);
}
