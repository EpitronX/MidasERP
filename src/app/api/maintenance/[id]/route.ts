import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { maintenancesPlanifiees } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

// Annulation (pas de suppression physique, cohérent avec le reste de
// l'application) : l'annonce reste visible dans l'historique, annuleeLe
// renseigné.
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "maintenancesPlanifiees", "suppression");
  if (refus) return refus;

  const { id } = await params;

  await db
    .update(maintenancesPlanifiees)
    .set({ annuleeLe: new Date() })
    .where(eq(maintenancesPlanifiees.id, id));

  return NextResponse.json({ ok: true });
}
