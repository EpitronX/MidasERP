import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { rechercherEntreprises } from "@/lib/recherche-entreprises";

// Proxy de recherche-entreprises.api.gouv.fr (pas de clé, mais on garde la
// session exigée côté MIDAS et on évite d'exposer l'appel externe direct
// au navigateur).
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "organisationProfil", "ecriture");
  if (refus) return refus;

  const q = request.nextUrl.searchParams.get("q") ?? "";
  if (q.trim().length < 2) {
    return NextResponse.json({ resultats: [] });
  }

  try {
    const resultats = await rechercherEntreprises(q);
    return NextResponse.json({ resultats });
  } catch {
    return NextResponse.json(
      { error: "Service de recherche d'entreprises momentanément indisponible." },
      { status: 502 },
    );
  }
}
