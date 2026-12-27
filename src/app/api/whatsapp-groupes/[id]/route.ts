import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { whatsappGroupes } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { whatsappGroupeSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "whatsappGroupes", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(
    whatsappGroupeSchema.partial(),
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [mis_a_jour] = await db
    .update(whatsappGroupes)
    .set(validation.donnees)
    .where(eq(whatsappGroupes.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "whatsappGroupes", whatsappGroupes, id);
}
