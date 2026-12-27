import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parametresFacturation } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { parametresFacturationSchema, validerCorps } from "@/lib/validation";

// Table à une seule ligne (singleton), même principe que
// /api/vitrine-informations : créée si absente, mise à jour sinon.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "parametresFacturation", "lecture");
  if (refus) return refus;

  const [ligne] = await db.select().from(parametresFacturation).limit(1);
  return NextResponse.json(ligne ?? null);
}

export async function PUT(request: NextRequest) {
  const refus = verifierDroit(request, "parametresFacturation", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(
    parametresFacturationSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [existante] = await db.select().from(parametresFacturation).limit(1);

  const valeurs = {
    nomEmetteur: validation.donnees.nomEmetteur,
    adresseEmetteur: validation.donnees.adresseEmetteur || null,
    siret: validation.donnees.siret || null,
    tvaIntracommunautaire: validation.donnees.tvaIntracommunautaire || null,
    updatedAt: new Date(),
  };

  const [sauvegardee] = existante
    ? await db
        .update(parametresFacturation)
        .set(valeurs)
        .where(eq(parametresFacturation.id, existante.id))
        .returning()
    : await db.insert(parametresFacturation).values(valeurs).returning();

  return NextResponse.json(sauvegardee);
}
