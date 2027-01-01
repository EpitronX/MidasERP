import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clesApi } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { refuserSiCleInterneInvalide } from "@/lib/cle-interne";
import { lireCorps, validerCorps } from "@/lib/validation";
import { revoquerJetonsParCleId } from "@/lib/jeton-api-publique";

const revocationSchema = z.object({
  clientId: z.string().uuid("Client requis"),
});

// Révocation (registre central, appelé par le conteneur du client,
// clientId vérifié pour qu'un client ne puisse révoquer que ses propres
// clés). Irréversible : voir /api/cles-api/jeton, qui refuse tout nouveau
// jeton pour une clé revoqueeLe. Révoque aussi les jetons déjà émis
// (jti) via la liste de révocation partagée (T-023).
async function gererRevocation(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const refusDroit = verifierDroit(request, "clesApi", "ecriture");
  if (refusDroit) return refusDroit;

  const refus = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE");
  if (refus) return refus;

  const { id } = await params;
  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }
  const validation = validerCorps(revocationSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  let revoquee: { id: string } | undefined;
  try {
    [revoquee] = await db
      .update(clesApi)
      .set({ revoqueeLe: new Date() })
      .where(
        and(
          eq(clesApi.id, id),
          eq(clesApi.clientId, validation.donnees.clientId),
        ),
      )
      .returning({ id: clesApi.id });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de la révocation" },
      { status: 500 },
    );
  }

  if (!revoquee) {
    return NextResponse.json({ error: "Clé introuvable" }, { status: 404 });
  }

  // Révocation des jetons déjà émis pour cette clé (T-023)
  // Best-effort : on logue le nombre de jetons révoqués, mais on ne fait
  // pas échouer la requête si ça rate (la clé est déjà marquée revoqueeLe).
  const nbRevokes = await revoquerJetonsParCleId(id);
  if (nbRevokes > 0) {
    console.info(
      `[cles-api] ${nbRevokes} jeton(s) révoqué(s) pour la clé ${id}`,
    );
  }

  return new NextResponse(null, { status: 204 });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return gererRevocation(request, { params });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return gererRevocation(request, { params });
}
