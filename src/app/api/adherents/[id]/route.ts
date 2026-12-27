import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adherents } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { adherentSchema, validerCorps } from "@/lib/validation";
import { supprimerParId } from "@/lib/api";
import { validerEtPreparerChampsPersonnalises } from "@/lib/champs-personnalises";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "adherents", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [adherent] = await db
    .select()
    .from(adherents)
    .where(eq(adherents.id, id))
    .limit(1);

  if (!adherent) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(adherent);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "adherents", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const corps = await request.json();

  const validation = validerCorps(adherentSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const champsPersonnalises = await validerEtPreparerChampsPersonnalises(
    "adherent",
    corps.champsPersonnalises,
  );
  if (!champsPersonnalises.succes) {
    return NextResponse.json(
      { error: champsPersonnalises.erreur },
      { status: 400 },
    );
  }

  const d = validation.donnees;
  const [mis_a_jour] = await db
    .update(adherents)
    .set({
      contactId: d.contactId ?? null,
      dateAdhesion: d.dateAdhesion,
      alerte: d.alerte ?? false,
      champsPersonnalises: champsPersonnalises.donnees,
    })
    .where(eq(adherents.id, id))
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
  return supprimerParId(request, "adherents", adherents, id);
}
