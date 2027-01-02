import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { dons } from "@/db/schema-metier";
import { supprimerParId } from "@/lib/api";
import { verifierDroit } from "@/lib/autorisation";
import { donSchema, idSchema, lireCorps, validerCorps } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "dons", "lecture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const [don] = await db.select().from(dons).where(eq(dons.id, id)).limit(1);

  if (!don) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(don);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "dons", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(donSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [maj] = await db
    .update(dons)
    .set({
      donateurId: d.donateurId || null,
      montant: d.montant.toString(),
      dateDon: d.dateDon || null,
      commentaire: d.commentaire || null,
    })
    .where(eq(dons.id, id))
    .returning();

  if (!maj) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(maj);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "dons", "suppression");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  return supprimerParId(request, "dons", dons, id);
}
