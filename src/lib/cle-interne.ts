import { timingSafeEqual } from "crypto";
import { type NextRequest, NextResponse } from "next/server";

export const EN_TETE_CLE_INTERNE = "x-cle-interne";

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

// Valide qu'une clé d'environnement est utilisable (non absente, non
// placeholder, longueur suffisante). Renvoie la valeur normalisée (trim)
// pour la comparaison en temps constant, ou null si inutilisable.
function cleInterneUtilisable(cle: string | undefined): string | null {
  if (!cle) return null;
  const valeur = cle.trim();
  if (valeur.length < LONGUEUR_CLE_MIN) return null;
  if (PLACEHOLDERS_CLE.some((jeton) => valeur.toLowerCase().includes(jeton))) {
    return null;
  }
  return valeur;
}

// Garde des endpoints registre appelés par les conteneurs clients (pas par un
// navigateur) : secret partagé en en-tête `x-cle-interne`, comparé en temps
// constant. Variable absente/placeholder/trop courte = service non configuré
// (503), jamais accès ouvert. `nomVariable` est le nom de la variable
// d'environnement (ex. "CLES_API_CLE_INTERNE", "SAV_S2S_CLE_INTERNE",
// "BREVO_QUOTA_CLE_INTERNE").
export function refuserSiCleInterneInvalide(
  request: NextRequest,
  nomVariable: string,
): NextResponse | null {
  const attendu = cleInterneUtilisable(process.env[nomVariable]);
  if (!attendu) {
    return NextResponse.json(
      { error: "Erreur de configuration serveur" },
      { status: 503 },
    );
  }

  const recu = request.headers.get(EN_TETE_CLE_INTERNE) ?? "";
  const fourniBuffer = Buffer.from(recu);
  const attenduBuffer = Buffer.from(attendu);
  if (
    fourniBuffer.length !== attenduBuffer.length ||
    !timingSafeEqual(fourniBuffer, attenduBuffer)
  ) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }
  return null;
}
