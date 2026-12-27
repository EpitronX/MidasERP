import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tauxTva } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { tauxTvaSchema, validerCorps } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "tauxTva", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(tauxTvaSchema.partial(), await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const { id } = await params;
  const { taux, ...reste } = validation.donnees;
  const [resultat] = await db
    .update(tauxTva)
    .set({ ...reste, ...(taux !== undefined ? { taux: taux.toString() } : {}) })
    .where(eq(tauxTva.id, id))
    .returning();

  if (!resultat) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(resultat);
}

// Pas de suppression physique : un taux déjà utilisé par des documents
// historiques doit rester lisible. "Supprimer" désactive seulement (actif
// = false), cohérent avec le reste de l'application.
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "tauxTva", "suppression");
  if (refus) return refus;

  const { id } = await params;
  const [resultat] = await db
    .update(tauxTva)
    .set({ actif: false })
    .where(eq(tauxTva.id, id))
    .returning();

  if (!resultat) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(resultat);
}
