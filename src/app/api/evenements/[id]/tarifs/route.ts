import { asc, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { evenements, tarifsBillets } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { idSchema, lireCorps, tarifBilletSchema, validerCorps } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "evenements", "lecture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const [evenement] = await db
    .select({ id: evenements.id })
    .from(evenements)
    .where(eq(evenements.id, id))
    .limit(1);
  if (!evenement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const tarifs = await db
    .select()
    .from(tarifsBillets)
    .where(eq(tarifsBillets.evenementId, id))
    .orderBy(asc(tarifsBillets.ordre), asc(tarifsBillets.createdAt));

  return NextResponse.json(tarifs);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "evenements", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide" }, { status: 400 });
  }

  const [evenement] = await db
    .select({ id: evenements.id })
    .from(evenements)
    .where(eq(evenements.id, id))
    .limit(1);
  if (!evenement) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(tarifBilletSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(tarifsBillets)
    .values({
      evenementId: id,
      libelle: d.libelle,
      prix: String(d.prix), // centimes entiers
      quota: d.quota ?? null,
      actif: d.actif ?? true,
      ordre: d.ordre ?? 0,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
