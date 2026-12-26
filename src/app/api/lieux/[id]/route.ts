import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { lieux } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "lieux", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const body = await request.json();

  const [mis_a_jour] = await db
    .update(lieux)
    .set({
      nom: body.nom,
      adresse: body.adresse ?? null,
      ville: body.ville ?? null,
      capacite: body.capacite ?? null,
      contact: body.contact ?? null,
    })
    .where(eq(lieux.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}
