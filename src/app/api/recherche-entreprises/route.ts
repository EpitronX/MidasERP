import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { rechercherEntreprises } from "@/lib/recherche-entreprises";

// Proxy serveur vers recherche-entreprises.api.gouv.fr : évite d'exposer
// l'appel externe au navigateur et réutilise le contrôle de droit déjà en
// place sur "contacts" (ce point d'entrée ne sert qu'à préremplir le
// formulaire de tiers, jamais utilisé seul).
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "contacts", "ecriture");
  if (refus) return refus;

  const q = request.nextUrl.searchParams.get("q") ?? "";
  if (!q.trim()) {
    return NextResponse.json({ error: "Paramètre q requis" }, { status: 400 });
  }

  try {
    const resultats = await rechercherEntreprises(q);
    return NextResponse.json(resultats);
  } catch {
    return NextResponse.json(
      { error: "Recherche indisponible, saisissez les informations manuellement." },
      { status: 502 },
    );
  }
}
