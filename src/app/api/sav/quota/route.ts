import { NextRequest, NextResponse } from "next/server";
import { obtenirQuotaSav } from "@/lib/sav-quota";

// Appelé par chaque conteneur client (D13, non bloquant) pour afficher le
// bandeau de quota sur /support, sans attendre la création d'un ticket.
export async function GET(request: NextRequest) {
  const clientId = request.nextUrl.searchParams.get("clientId");
  if (!clientId) {
    return NextResponse.json({ error: "clientId manquant" }, { status: 400 });
  }

  const quota = await obtenirQuotaSav(clientId);
  return NextResponse.json(quota);
}
