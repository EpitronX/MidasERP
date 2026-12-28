import { timingSafeEqual } from "crypto";
import { type NextRequest, NextResponse } from "next/server";

export const EN_TETE_CLE_INTERNE = "x-cle-interne";

// Garde des endpoints registre appelés par les conteneurs clients (pas par un
// navigateur) : secret partagé en en-tête, comparé en temps constant.
// Variable absente = service non configuré (503), jamais accès ouvert.
export function refuserSiCleInterneInvalide(
  request: NextRequest,
  nomVariable: "CLES_API_CLE_INTERNE",
): NextResponse | null {
  const attendu = process.env[nomVariable];
  if (!attendu) {
    return NextResponse.json(
      { error: `${nomVariable} n'est pas configuré sur le registre` },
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
