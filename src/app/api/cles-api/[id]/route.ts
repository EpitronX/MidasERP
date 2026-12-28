import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { clesApi } from "@/db/schema";
import { validerCorps } from "@/lib/validation";
import { refuserSiCleInterneInvalide } from "@/lib/cle-interne";

const revocationSchema = z.object({
  clientId: z.string().uuid("Client requis"),
});

// Révocation (registre central, appelé par le conteneur du client,
// clientId vérifié pour qu'un client ne puisse révoquer que ses propres
// clés). Irréversible : voir /api/cles-api/jeton, qui refuse tout nouveau
// jeton pour une clé revoqueeLe.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE");
  if (refus) return refus;

  const { id } = await params;
  const validation = validerCorps(revocationSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [revoquee] = await db
    .update(clesApi)
    .set({ revoqueeLe: new Date() })
    .where(and(eq(clesApi.id, id), eq(clesApi.clientId, validation.donnees.clientId)))
    .returning({ id: clesApi.id });

  if (!revoquee) {
    return NextResponse.json({ error: "Clé introuvable" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
