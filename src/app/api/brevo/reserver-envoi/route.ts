import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { reserverEnvoiBrevo } from "@/lib/brevo-quota";
import { validerCorps } from "@/lib/validation";

// Endpoint interne, appelé par chaque conteneur client avant d'envoyer un
// e-mail via le compte Brevo mutualisé de son palier (pas par un
// utilisateur final : pas de session, authentification par clé partagée).
// Le registre central est le seul endroit qui connaît l'usage de TOUS les
// clients, donc le seul capable d'arbitrer un quota qui leur est commun.
const corpsSchema = z.object({
  clientId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const cle = process.env.BREVO_QUOTA_CLE_INTERNE;
  if (!cle) {
    return NextResponse.json(
      { error: "Configuration serveur incomplète" },
      { status: 500 },
    );
  }

  const cleRecue = request.headers.get("x-cle-interne");
  if (!cleRecue) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const tamponCleRecue = Buffer.from(cleRecue);
  const tamponCle = Buffer.from(cle);
  if (tamponCleRecue.length !== tamponCle.length || !timingSafeEqual(tamponCleRecue, tamponCle)) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const validation = validerCorps(corpsSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const decision = await reserverEnvoiBrevo(validation.donnees.clientId);

  if (!decision.autorise) {
    const messages: Record<string, string> = {
      client: "Plafond d'envoi quotidien atteint pour ce compte. Passez à un palier supérieur pour envoyer davantage.",
      compte: "Le compte Brevo mutualisé a atteint son plafond quotidien, réessayez demain.",
      non_configure: "Aucun plafond configuré pour ce palier : contactez l'éditeur.",
    };
    return NextResponse.json(
      { autorise: false, raison: decision.raison, message: messages[decision.raison] },
      { status: 429 },
    );
  }

  return NextResponse.json({ autorise: true });
}
