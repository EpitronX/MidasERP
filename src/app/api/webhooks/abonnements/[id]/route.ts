import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { webhooksAbonnements } from "@/db/schema-webhooks";
import { verifierDroit } from "@/lib/autorisation";
import { validerCorps, webhookAbonnementSchema } from "@/lib/validation";
import { consignerAudit } from "@/lib/audit";
import { supprimerParId } from "@/lib/api";
import { sansSecret } from "@/lib/webhooks-sans-secret";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "webhooksAbonnements", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(
    webhookAbonnementSchema.partial(),
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const misAJour = await db.transaction(async (tx) => {
    const [avant] = await tx
      .select()
      .from(webhooksAbonnements)
      .where(eq(webhooksAbonnements.id, id))
      .limit(1);
    if (!avant) return null;

    const [apres] = await tx
      .update(webhooksAbonnements)
      .set(validation.donnees)
      .where(eq(webhooksAbonnements.id, id))
      .returning();

    await consignerAudit(tx, request, {
      action: "modification",
      table: "webhooksAbonnements",
      entiteId: id,
      avant: { ...avant, secret: "•••" },
      apres: { ...apres, secret: "•••" },
    });

    return apres;
  });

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
  return supprimerParId(
    request,
    "webhooksAbonnements",
    webhooksAbonnements,
    id,
  );
}
