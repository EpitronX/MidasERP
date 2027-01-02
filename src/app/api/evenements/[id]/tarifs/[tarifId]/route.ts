import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { tarifsBillets } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { idSchema, lireCorps, tarifBilletMajSchema, validerCorps } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; tarifId: string }> },
) {
  const refus = verifierDroit(request, "evenements", "ecriture");
  if (refus) return refus;

  const { id, tarifId } = await params;
  if (!idSchema.safeParse(id).success || !idSchema.safeParse(tarifId).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(tarifBilletMajSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const valeurs: Record<string, unknown> = {};
  if (d.libelle !== undefined) valeurs.libelle = d.libelle;
  if (d.prix !== undefined) valeurs.prix = String(d.prix);
  if (d.quota !== undefined) valeurs.quota = d.quota;
  if (d.actif !== undefined) valeurs.actif = d.actif;
  if (d.ordre !== undefined) valeurs.ordre = d.ordre;

  if (Object.keys(valeurs).length === 0) {
    return NextResponse.json({ error: "Aucune modification fournie" }, { status: 400 });
  }

  const [maj] = await db
    .update(tarifsBillets)
    .set(valeurs)
    .where(and(eq(tarifsBillets.id, tarifId), eq(tarifsBillets.evenementId, id)))
    .returning();

  if (!maj) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(maj);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; tarifId: string }> },
) {
  const refus = verifierDroit(request, "evenements", "ecriture");
  if (refus) return refus;

  const { id, tarifId } = await params;
  if (!idSchema.safeParse(id).success || !idSchema.safeParse(tarifId).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const [supprime] = await db
    .delete(tarifsBillets)
    .where(and(eq(tarifsBillets.id, tarifId), eq(tarifsBillets.evenementId, id)))
    .returning({ id: tarifsBillets.id });

  if (!supprime) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
