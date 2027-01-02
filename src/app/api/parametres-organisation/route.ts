import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parametresOrganisation } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { parametresOrganisationSchema, validerCorps } from "@/lib/validation";

// Table à une seule ligne (singleton), même principe que
// /api/parametres-facturation : créée si absente, mise à jour sinon.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "parametresOrganisation", "lecture");
  if (refus) return refus;

  const [ligne] = await db.select().from(parametresOrganisation).limit(1);
  return NextResponse.json(ligne ?? null);
}

export async function PUT(request: NextRequest) {
  const refus = verifierDroit(request, "parametresOrganisation", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(
    parametresOrganisationSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [existante] = await db.select().from(parametresOrganisation).limit(1);

  const valeurs = {
    profil: validation.donnees.profil,
    activiteAutoEntrepreneur:
      validation.donnees.activiteAutoEntrepreneur || null,
    regimeTva: validation.donnees.regimeTva,
    tvaExigibilite: validation.donnees.tvaExigibilite,
    updatedAt: new Date(),
  };

  const [sauvegardee] = existante
    ? await db
        .update(parametresOrganisation)
        .set(valeurs)
        .where(eq(parametresOrganisation.id, existante.id))
        .returning()
    : await db.insert(parametresOrganisation).values(valeurs).returning();

  return NextResponse.json(sauvegardee);
}
