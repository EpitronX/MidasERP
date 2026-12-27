import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { webhooksAbonnements } from "@/db/schema-webhooks";
import { supprimerParId } from "@/lib/api";
import { verifierDroit } from "@/lib/autorisation";
import { validerCorps, webhookAbonnementSchema } from "@/lib/validation";
import { sansSecret } from "@/lib/webhooks";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const refus = verifierDroit(request, "webhooksAbonnements", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const validation = validerCorps(webhookAbonnementSchema.partial(), await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  if (Object.keys(validation.donnees).length === 0) {
    return NextResponse.json({ error: "Aucun champ a modifier" }, { status: 400 });
  }

  const [misAJour] = await db
    .update(webhooksAbonnements)
    .set(validation.donnees)
    .where(eq(webhooksAbonnements.id, id))
    .returning();

  if (!misAJour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(sansSecret(misAJour));
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "webhooksAbonnements", webhooksAbonnements, id);
}
