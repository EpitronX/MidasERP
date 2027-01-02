import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { creerMaCleApi, listerMesClesApi } from "@/lib/cles-api-registre";
import { cleApiCreationSchema, lireCorps, validerCorps } from "@/lib/validation";
import { scopeValide } from "@/lib/api-publique-scopes";

// Proxy conteneur client -> registre central (REGISTRE_URL/CLIENT_ID,
// D13), même principe que /api/support/tickets : authentifie
// l'administrateur local, puis relaie au registre sans exposer clientId
// ni REGISTRE_URL au navigateur.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "clesApi", "lecture");
  if (refus) return refus;

  const liste = await listerMesClesApi();
  if (liste === undefined) {
    return NextResponse.json(
      { error: "Registre central injoignable ou non configuré." },
      { status: 503 },
    );
  }

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "clesApi", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(
    cleApiCreationSchema.omit({ clientId: true }),
    lecture.corps,
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const scopesInvalides = validation.donnees.scopes.filter((scope) => !scopeValide(scope));
  if (scopesInvalides.length > 0) {
    return NextResponse.json(
      { error: `Scope(s) inconnu(s) : ${scopesInvalides.join(", ")}` },
      { status: 400 },
    );
  }

  const cree = await creerMaCleApi(validation.donnees);
  if (cree === undefined) {
    return NextResponse.json(
      { error: "Registre central injoignable ou non configuré." },
      { status: 503 },
    );
  }

  return NextResponse.json(cree, { status: 201 });
}
