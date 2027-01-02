import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { comptesBancaires } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { compteBancaireSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "comptesBancaires", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const validation = validerCorps(compteBancaireSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [mis_a_jour] = await db
    .update(comptesBancaires)
    .set({
      nom: d.nom,
      ibanMasque: d.ibanMasque ?? null,
      estCompteReserve: d.estCompteReserve ?? false,
      actif: d.actif ?? true,
    })
    .where(eq(comptesBancaires.id, id))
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
  return supprimerParId(request, "comptesBancaires", comptesBancaires, id);
}
