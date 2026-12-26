import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { echanges } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { echangeSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "echanges", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [echange] = await db
    .select()
    .from(echanges)
    .where(eq(echanges.id, id))
    .limit(1);

  if (!echange) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(echange);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "echanges", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(echangeSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [mis_a_jour] = await db
    .update(echanges)
    .set({
      contactId: d.contactId ?? null,
      canal: d.canal ?? null,
      resume: d.resume ?? null,
    })
    .where(eq(echanges.id, id))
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
  return supprimerParId(request, "echanges", echanges, id);
}
