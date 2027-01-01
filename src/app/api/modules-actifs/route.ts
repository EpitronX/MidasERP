import { type NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { listerModulesSouscritsDistant } from "@/lib/modules-client";

// Côté conteneur client : liste les modules du store réellement souscrits
// (approuvés/activés) par cette structure, via le registre central.
// Repli non bloquant (D13) : une indisponibilité du registre se traduit
// par une erreur explicite, jamais par une exception qui casserait l'UI.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "abonnementsModules", "lecture");
  if (refus) return refus;

  const resultat = await listerModulesSouscritsDistant();

  if (!resultat.disponible) {
    return NextResponse.json({ error: resultat.raison }, { status: 503 });
  }

  return NextResponse.json(resultat.modules);
}
