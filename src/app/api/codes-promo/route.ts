import { desc } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { codesPromo } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { normaliserCodePromo } from "@/lib/codes-promo";
import { creerCodePromoSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "codesPromo", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(codesPromo)
    .orderBy(desc(codesPromo.createdAt))
    .limit(500);

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "codesPromo", "ecriture");
  if (refus) return refus;

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const validation = validerCorps(creerCodePromoSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const codeNormalise = normaliserCodePromo(validation.donnees.code);
  if (!codeNormalise) {
    return NextResponse.json({ error: "Le code promo est requis" }, { status: 400 });
  }

  try {
    const [cree] = await db
      .insert(codesPromo)
      .values({
        code: codeNormalise,
        type: validation.donnees.type,
        valeur: String(validation.donnees.valeur),
        evenementId: validation.donnees.evenementId ?? null,
        dateExpiration: validation.donnees.dateExpiration
          ? new Date(validation.donnees.dateExpiration)
          : null,
        maxUtilisations: validation.donnees.maxUtilisations ?? null,
        actif: validation.donnees.actif ?? true,
      })
      .returning();

    return NextResponse.json(cree, { status: 201 });
  } catch (err) {
    // Conflit unicite code
    if (err instanceof Error && "code" in err && (err as { code?: string }).code === "23505") {
      return NextResponse.json(
        { error: "Un code promo avec ce code existe deja" },
        { status: 409 },
      );
    }
    throw err;
  }
}
