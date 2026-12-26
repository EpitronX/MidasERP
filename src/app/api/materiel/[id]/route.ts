import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { materiel } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { materielSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "materiel", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [item] = await db
    .select()
    .from(materiel)
    .where(eq(materiel.id, id))
    .limit(1);

  if (!item) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(item);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "materiel", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(materielSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [mis_a_jour] = await db
    .update(materiel)
    .set(validation.donnees)
    .where(eq(materiel.id, id))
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
  return supprimerParId(request, "materiel", materiel, id);
}
