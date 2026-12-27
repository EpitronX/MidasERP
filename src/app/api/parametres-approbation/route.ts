import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parametresApprobation } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { parametresApprobationSchema, validerCorps } from "@/lib/validation";

// Table à une seule ligne (singleton), même principe que
// /api/parametres-facturation. montantSeuil null = moteur d'approbation
// désactivé (comportement par défaut, inchangé pour un client qui ne l'a
// pas activé).
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "parametresApprobation", "lecture");
  if (refus) return refus;

  const [ligne] = await db.select().from(parametresApprobation).limit(1);
  return NextResponse.json(ligne ?? null);
}

export async function PUT(request: NextRequest) {
  const refus = verifierDroit(request, "parametresApprobation", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(
    parametresApprobationSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [existante] = await db.select().from(parametresApprobation).limit(1);

  const valeurs = {
    montantSeuil:
      validation.donnees.montantSeuil !== null
        ? String(validation.donnees.montantSeuil)
        : null,
    updatedAt: new Date(),
  };

  const [sauvegardee] = existante
    ? await db
        .update(parametresApprobation)
        .set(valeurs)
        .where(eq(parametresApprobation.id, existante.id))
        .returning()
    : await db.insert(parametresApprobation).values(valeurs).returning();

  return NextResponse.json(sauvegardee);
}
