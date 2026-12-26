import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { consentements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { consentementSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "consentements", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [consentement] = await db
    .select()
    .from(consentements)
    .where(eq(consentements.id, id))
    .limit(1);

  if (!consentement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(consentement);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "consentements", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(consentementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [mis_a_jour] = await db
    .update(consentements)
    .set(validation.donnees)
    .where(eq(consentements.id, id))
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
  return supprimerParId(request, "consentements", consentements, id);
}
