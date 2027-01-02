import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { obtenirSession } from "@/lib/autorisation";
import { lireCorps, validerCorps } from "@/lib/validation";
import { executerModuleDistant } from "@/lib/modules-client";

const executionSchema = z.object({
  fonctionExportee: z.string().trim().min(1).max(200),
  entree: z.unknown().optional(),
});

// Côté conteneur client : relaie l'appel vers le registre central
// (src/lib/modules-client.ts), ouvert à tout utilisateur connecté (le
// module lui-même n'expose que ce que ses capacités approuvées
// autorisent, voir le cadrage sécurité du store).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const { slug } = await params;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.erreur },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(executionSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const resultat = await executerModuleDistant(
    slug,
    validation.donnees.fonctionExportee,
    validation.donnees.entree,
  );

  if (!resultat.disponible) {
    return NextResponse.json({ error: resultat.raison }, { status: 503 });
  }

  return NextResponse.json({ sortie: resultat.sortie });
}
