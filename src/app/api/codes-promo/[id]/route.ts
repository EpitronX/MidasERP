import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { codesPromo } from "@/db/schema-metier";
import { supprimerParId } from "@/lib/api";
import { verifierDroit } from "@/lib/autorisation";
import { normaliserCodePromo } from "@/lib/codes-promo";
import { modifierCodePromoSchema, validerCorps } from "@/lib/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "codesPromo", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [ligne] = await db
    .select()
    .from(codesPromo)
    .where(eq(codesPromo.id, id))
    .limit(1);

  if (!ligne) {
    return NextResponse.json({ error: "Code promo introuvable" }, { status: 404 });
  }
  return NextResponse.json(ligne);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "codesPromo", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const validation = validerCorps(modifierCodePromoSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const donnees = validation.donnees;
  if (Object.keys(donnees).length === 0) {
    return NextResponse.json({ error: "Aucune modification fournie" }, { status: 400 });
  }

  const valeurs: Record<string, unknown> = {};
  if (donnees.code !== undefined) {
    const codeNormalise = normaliserCodePromo(donnees.code);
    if (!codeNormalise) {
      return NextResponse.json({ error: "Le code promo est requis" }, { status: 400 });
    }
    valeurs.code = codeNormalise;
  }
  if (donnees.type !== undefined) valeurs.type = donnees.type;
  if (donnees.valeur !== undefined) valeurs.valeur = String(donnees.valeur);
  if (donnees.evenementId !== undefined) valeurs.evenementId = donnees.evenementId ?? null;
  if (donnees.dateExpiration !== undefined) {
    valeurs.dateExpiration = donnees.dateExpiration ? new Date(donnees.dateExpiration) : null;
  }
  if (donnees.maxUtilisations !== undefined) valeurs.maxUtilisations = donnees.maxUtilisations ?? null;
  if (donnees.actif !== undefined) valeurs.actif = donnees.actif;

  try {
    const [misAJour] = await db
      .update(codesPromo)
      .set(valeurs)
      .where(eq(codesPromo.id, id))
      .returning();

    if (!misAJour) {
      return NextResponse.json({ error: "Code promo introuvable" }, { status: 404 });
    }
    return NextResponse.json(misAJour);
  } catch (err) {
    if (err instanceof Error && "code" in err && (err as { code?: string }).code === "23505") {
      return NextResponse.json(
        { error: "Un code promo avec ce code existe deja" },
        { status: 409 },
      );
    }
    throw err;
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return supprimerParId(request, "codesPromo", codesPromo, id);
}
