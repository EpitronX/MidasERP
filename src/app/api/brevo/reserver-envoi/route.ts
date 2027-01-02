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
// lie le clientId déclaré à l'identité de l'appelant. Fail-closed (audit 3ouu
// B1) : si le secret n'est pas configuré (absent, placeholder ou trop court),
// la route répond 503 avant tout traitement — jamais de fail-open qui
// accepterait un clientId déclaratif sans preuve d'appartenance.
const corpsSchema = z.object({
  clientId: z.string().uuid(),
});

// Placeholders publics de `.env.example` (mêmes jetons que
// `src/lib/env.ts`) : une valeur laissée telle quelle ne doit jamais
// servir de secret serveur, sous peine d'ouvrir la route à qui lit le
// dépôt. Longueur minimale : la valeur d'exemple fait 43 caractères mais
// n'est qu'un gabarit public, on exige une clé réellement longue.
const PLACEHOLDERS_CLE = [
  "changez-moi",
  "votre_secret",
  "changeme",
  "example",
  "secret",
];
const LONGUEUR_CLE_MIN = 32;

// P2-3 : refuse une clé absente, placeholder ou trop courte (et un secret
// composé d'espaces, qui passerait un simple test de vérité). Renvoie la
// valeur normalisée (trim) pour la comparaison en temps constant.
// Sert aux deux secrets de la route : la clé interne partagée ET le secret
// HMAC client (fail-closed, audit 3ouu B1).
function secretUtilisable(cle: string | undefined): string | null {
  if (!cle) return null;
  const valeur = cle.trim();
  if (valeur.length < LONGUEUR_CLE_MIN) return null;
  if (PLACEHOLDERS_CLE.some((jeton) => valeur.toLowerCase().includes(jeton))) {
    return null;
  }
  return valeur;
}

// Rejet si la signature absente/incorrecte, et compteur pour le rate-limit
// (source : en-tête proxy, voir remarque dans src/lib/limiteur.ts).
// Fail-closed (audit 3ouu B1) : si le secret HMAC client est absent,
// placeholder ou trop court, on refuse la signature (401) — ce n'est pas
// une erreur de configuration serveur (503), c'est un secret de signature
// côté registre. Le secret est validé ici, pas en amont.
function verifierSignature(
  clientId: string,
  signature: string | null,
  secret: string | null,
): boolean {
  if (!signature || !secret) return false;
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
  // Fail-closed (audit 3ouu B1) : sans la clé interne partagée exploitable,
  // aucun traitement n'a lieu — réponse 503 avant même le rate-limit, le
  // corps ou l'auth. Jamais de 500 : c'est un service non configuré, pas
  // une erreur serveur. On ne renseigne jamais la valeur (ni même le nom
  // d'une variable) dans la réponse pour éviter toute fuite.
  const cle = secretUtilisable(process.env.BREVO_QUOTA_CLE_INTERNE);
  if (!cle) {
    return NextResponse.json(
      { error: "Service d'emails temporairement indisponible" },
      { status: 503 },
    );
  }

  // Le secret HMAC client (BREVO_QUOTA_SECRET_CLIENT) n'est PAS une
  // configuration serveur : s'il est absent, placeholder ou trop court,
  // la vérification HMAC échouera (401), pas un 503. C'est un secret de
  // signature côté registre, pas une dépendance d'infrastructure du
  // conteneur central.
  const secretClient = secretUtilisable(process.env.BREVO_QUOTA_SECRET_CLIENT);

  // Rate-limit : source = adresse réseau de l'appelant (conteneur client).
  const source =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "inconnu";
  const cleLimiteur = `brevo:reserver-envoi:${source}`;
  if (await estLimite(cleLimiteur)) {
    return NextResponse.json(
      { error: "Trop de tentatives, réessayez plus tard." },
      { status: 429 },
    );
  }

  const cleRecue = request.headers.get("x-cle-interne");
  if (!cleRecue) {
    await enregistrerEchec(cleLimiteur);
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const tamponCleRecue = Buffer.from(cleRecue);
  const tamponCle = Buffer.from(cle);
  if (
    tamponCleRecue.length !== tamponCle.length ||
    !timingSafeEqual(tamponCleRecue, tamponCle)
  ) {
    await enregistrerEchec(cleLimiteur);
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  // P2-2 : un corps absent ou non JSON doit être une faute client (400),
  // pas un 500 hors format `{ error }` : `request.json()` lève avant que
  // `validerCorps` ne soit jamais appelé.
  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    await enregistrerEchec(cleLimiteur);
    return NextResponse.json(
      { error: "Corps de requête invalide : JSON attendu." },
      { status: 400 },
    );
  }

  const validation = validerCorps(corpsSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  // Lien clientId ↔ appelant : le clientId déclaré doit être signé par le
  // conteneur appelant (sinon, un conteneur connu pourrait consommer le
  // quota d'un autre client en déclarant son UUID).
  const signature = request.headers.get("x-signature-client");
  if (
    !verifierSignature(validation.donnees.clientId, signature, secretClient)
  ) {
    await enregistrerEchec(cleLimiteur);
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const decision = await reserverEnvoiBrevo(validation.donnees.clientId);

  if (!decision.autorise) {
    const messages: Record<"client" | "compte" | "non_configure" | "erreur", string> = {
      client:
        "Plafond d'envoi quotidien atteint pour ce compte. Passez à un palier supérieur pour envoyer davantage.",
      compte:
        "Le compte Brevo mutualisé a atteint son plafond quotidien, réessayez demain.",
      non_configure:
        "Aucun plafond configuré pour ce palier : contactez l'éditeur.",
      erreur:
        "Service de quota temporairement indisponible, réessayez plus tard.",
    };
    // "erreur" = refus transitoire (DB/état illisible) : 503 pour distinguer
    // d'un dépassement de quota (429) et permettre au client de réessayer.
    const statutHttp = decision.raison === "erreur" ? 503 : 429;
    return NextResponse.json(
      {
        autorise: false,
        raison: decision.raison,
        message: messages[decision.raison],
      },
      { status: statutHttp },
    );
  }

  return NextResponse.json({ autorise: true });
}
