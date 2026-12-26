import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { artistes } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "artistes", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const body = await request.json();

  const [mis_a_jour] = await db
    .update(artistes)
    .set({
      nom: body.nom,
      email: body.email ?? null,
      telephone: body.telephone ?? null,
      statutSocial: body.statutSocial ?? null,
      justificatifStatut: body.justificatifStatut ?? null,
    })
    .where(eq(artistes.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}
