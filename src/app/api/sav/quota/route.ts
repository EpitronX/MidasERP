import { NextRequest, NextResponse } from "next/server";
import { obtenirQuotaSav } from "@/lib/sav-quota";
import { refuserSiCleInterneInvalide } from "@/lib/cle-interne";
import { idSchema } from "@/lib/validation";

// Appelé par chaque conteneur client (D13, non bloquant) pour afficher le
// bandeau de quota sur /support, sans attendre la création d'un ticket.
// Authentification par clé interne S2S (SAV_S2S_CLE_INTERNE).
export async function GET(request: NextRequest) {
  // Vérification clé interne S2S en premier (fail-closed)
  const refus = refuserSiCleInterneInvalide(request, "SAV_S2S_CLE_INTERNE");
  if (refus) return refus;

  const clientId = request.nextUrl.searchParams.get("clientId");
  if (!clientId) {
    return NextResponse.json({ error: "clientId manquant" }, { status: 400 });
  }

  if (!idSchema.safeParse(clientId).success) {
    return NextResponse.json({ error: "Identifiant client invalide" }, { status: 400 });
  }

  const quota = await obtenirQuotaSav(clientId);
  return NextResponse.json(quota);
}
