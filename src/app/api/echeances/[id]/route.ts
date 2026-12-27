import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { echeances } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { echeanceSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "echeances", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [echeance] = await db
    .select()
    .from(echeances)
    .where(eq(echeances.id, id))
    .limit(1);

  if (!echeance) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(echeance);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "echeances", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const validation = validerCorps(echeanceSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [mis_a_jour] = await db
    .update(echeances)
    .set({
      libelle: d.libelle,
      dateEcheance: d.dateEcheance,
      montant: d.montant?.toString() ?? null,
      alerte: d.alerte ?? false,
      sens: d.sens ?? "sortie",
      recurrence: d.recurrence ?? null,
      actif: d.actif ?? true,
    })
    .where(eq(echeances.id, id))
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
  return supprimerParId(request, "echeances", echeances, id);
}
