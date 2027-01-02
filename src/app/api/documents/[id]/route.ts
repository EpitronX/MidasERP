import { and, eq, isNull } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { documents } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { gedActive } from "@/lib/ged-activation";
import { documentMajSchema, validerCorps } from "@/lib/validation";

const MESSAGE_NON_ACTIVE =
  "La GED (gestion électronique de documents) est réservée aux paliers Pro et Custom.";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "documents", "lecture");
  if (refus) return refus;
  if (!(await gedActive())) {
    return NextResponse.json(
      { error: MESSAGE_NON_ACTIVE, raison: "module_non_active" },
      { status: 403 },
    );
  }

  const { id } = await params;
  const [document] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, id))
    .limit(1);

  if (!document || document.retireLe) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  return NextResponse.json(document);
}

// Mise à jour des métadonnées (classement, description) et du statut de
// signature (consommé par le chantier signature électronique, thread
// séparé, qui met à jour statutSignature/signaturePrestataireId/
// signatureFichierUrl sur cette même ligne).
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "documents", "ecriture");
  if (refus) return refus;
  if (!(await gedActive())) {
    return NextResponse.json(
      { error: MESSAGE_NON_ACTIVE, raison: "module_non_active" },
      { status: 403 },
    );
  }

  const { id } = await params;
  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }
  const validation = validerCorps(documentMajSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  if (Object.keys(validation.donnees).length === 0) {
    return NextResponse.json(
      { error: "Aucune donnée à mettre à jour" },
      { status: 400 },
    );
  }

  const [misAJour] = await db
    .update(documents)
    .set({ ...validation.donnees, misAJourLe: new Date() })
    .where(and(eq(documents.id, id), isNull(documents.retireLe)))
    .returning();

  if (!misAJour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  return NextResponse.json(misAJour);
}

// Retrait logique uniquement : une facture ou un contrat ne se supprime
// jamais physiquement (pièce comptable ou légale), contrairement au
// DELETE physique des autres tables (cf. src/lib/api.ts).
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "documents", "suppression");
  if (refus) return refus;
  if (!(await gedActive())) {
    return NextResponse.json(
      { error: MESSAGE_NON_ACTIVE, raison: "module_non_active" },
      { status: 403 },
    );
  }

  const session = obtenirSession(request);
  const { id } = await params;

  const [retire] = await db
    .update(documents)
    .set({ retireLe: new Date(), retireParId: session?.userId ?? null })
    .where(and(eq(documents.id, id), isNull(documents.retireLe)))
    .returning();

  if (!retire) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
