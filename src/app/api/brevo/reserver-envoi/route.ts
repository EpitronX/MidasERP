import { createHmac, timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { reserverEnvoiBrevo } from "@/lib/brevo-quota";
import { enregistrerEchec, estLimite } from "@/lib/limiteur";
import { validerCorps } from "@/lib/validation";

// Endpoint interne, appelé par chaque conteneur client avant d'envoyer un
// e-mail via le compte Brevo mutualisé de son palier (pas par un
// utilisateur final : pas de session, authentification par clé partagée).
// Le registre central est le seul endroit qui connaît l'usage de TOUS les
// clients, donc le seul capable d'arbitrer un quota qui leur est commun.
// Sécurité : la clé partagée `x-cle-interne` prouve que l'appel vient d'un
// conteneur connu, mais n'empêche pas un conteneur de déclarer le
// `clientId` d'un autre. Le header `x-signature-client` porte une
// signature HMAC-SHA256 du clientId (secret dédié, lecture paresseuse) : elle
// lie le clientId déclaré à l'identité de l'appelant. Si le secret n'est pas
// configuré, la liaison est ignorée (dégradation silencieuse documentée dans
// le rapport T-029) plutôt que de bloquer l'envoi de tous les clients.
const corpsSchema = z.object({
  clientId: z.string().uuid(),
});

// Rejet si la signature absente/incorrecte, et compteur pour le rate-limit
// (source : en-tête proxy, voir remarque dans src/lib/limiteur.ts).
function verifierSignature(
  clientId: string,
  signature: string | null,
): boolean {
  const secret = process.env.BREVO_QUOTA_SECRET_CLIENT;
  if (!secret) {
    // Secret non configuré : dégradation silencieuse (aucune erreur au
    // démarrage, aucun blocage d'envoi). À configurer — cf. rapport T-029.
    return true;
  }
  if (!signature) return false;
  const attendu = createHmac("sha256", secret).update(clientId).digest("hex");
  const tamponSignature = Buffer.from(signature);
  const tamponAttendu = Buffer.from(attendu);
  // Comparaison en temps constant, après contrôle de longueur.
  return (
    tamponSignature.length === tamponAttendu.length &&
    timingSafeEqual(tamponSignature, tamponAttendu)
  );
}

export async function POST(request: NextRequest) {
  // Rate-limit : source = adresse réseau de l'appelant (conteneur client).
  const source =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "inconnu";
  const cleLimiteur = `brevo:reserver-envoi:${source}`;
  if (estLimite(cleLimiteur)) {
    return NextResponse.json(
      { error: "Trop de tentatives, réessayez plus tard." },
      { status: 429 },
    );
  }

  const cle = process.env.BREVO_QUOTA_CLE_INTERNE;
  if (!cle) {
    return NextResponse.json(
      { error: "Configuration serveur incomplète" },
      { status: 500 },
    );
  }

  const cleRecue = request.headers.get("x-cle-interne");
  if (!cleRecue) {
    enregistrerEchec(cleLimiteur);
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const tamponCleRecue = Buffer.from(cleRecue);
  const tamponCle = Buffer.from(cle);
  if (
    tamponCleRecue.length !== tamponCle.length ||
    !timingSafeEqual(tamponCleRecue, tamponCle)
  ) {
    enregistrerEchec(cleLimiteur);
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const validation = validerCorps(corpsSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  // Lien clientId ↔ appelant : le clientId déclaré doit être signé par le
  // conteneur appelant (sinon, un conteneur connu pourrait consommer le
  // quota d'un autre client en déclarant son UUID).
  const signature = request.headers.get("x-signature-client");
  if (!verifierSignature(validation.donnees.clientId, signature)) {
    enregistrerEchec(cleLimiteur);
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const decision = await reserverEnvoiBrevo(validation.donnees.clientId);

  if (!decision.autorise) {
    const messages: Record<string, string> = {
      client:
        "Plafond d'envoi quotidien atteint pour ce compte. Passez à un palier supérieur pour envoyer davantage.",
      compte:
        "Le compte Brevo mutualisé a atteint son plafond quotidien, réessayez demain.",
      non_configure:
        "Aucun plafond configuré pour ce palier : contactez l'éditeur.",
    };
    return NextResponse.json(
      {
        autorise: false,
        raison: decision.raison,
        message: messages[decision.raison],
      },
      { status: 429 },
    );
  }

  return NextResponse.json({ autorise: true });
}
