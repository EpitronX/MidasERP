import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parametresMediation } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { parametresMediationSchema, validerCorps } from "@/lib/validation";

// Table à une seule ligne (même logique que vitrineInformations) :
// mentions obligatoires du médiateur de la consommation à afficher sur les
// devis/factures adressés à des particuliers.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "parametresMediation", "lecture");
  if (refus) return refus;

  const [ligne] = await db.select().from(parametresMediation).limit(1);
  return NextResponse.json(ligne ?? null);
}

export async function PUT(request: NextRequest) {
  const refus = verifierDroit(request, "parametresMediation", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(parametresMediationSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [existante] = await db.select().from(parametresMediation).limit(1);

  const valeurs = {
    nomMediateur: validation.donnees.nomMediateur ?? "",
    adresseMediateur: validation.donnees.adresseMediateur || null,
    siteUrlMediateur: validation.donnees.siteUrlMediateur || null,
    updatedAt: new Date(),
  };

  const [sauvegardee] = existante
    ? await db
        .update(parametresMediation)
        .set(valeurs)
        .where(eq(parametresMediation.id, existante.id))
        .returning()
    : await db.insert(parametresMediation).values(valeurs).returning();

  return NextResponse.json(sauvegardee);
}
