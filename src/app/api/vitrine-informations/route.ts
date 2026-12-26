import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { vitrineInformations } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { vitrineInformationsSchema, validerCorps } from "@/lib/validation";
import { portfolioActif } from "@/lib/vitrine-portfolio";

// Table à une seule ligne : on la crée si elle n'existe pas encore,
// sinon on la met à jour.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "vitrineInformations", "lecture");
  if (refus) return refus;

  const [ligne] = await db.select().from(vitrineInformations).limit(1);
  return NextResponse.json(ligne ?? null);
}

export async function PUT(request: NextRequest) {
  const refus = verifierDroit(request, "vitrineInformations", "ecriture");
  if (refus) return refus;

  if (!(await portfolioActif())) {
    return NextResponse.json(
      { error: "Option \"portfolio vitrine\" non activée sur votre offre." },
      { status: 403 },
    );
  }

  const validation = validerCorps(vitrineInformationsSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [existante] = await db.select().from(vitrineInformations).limit(1);

  const valeurs = {
    texte: validation.donnees.texte ?? "",
    adresse: validation.donnees.adresse || null,
    email: validation.donnees.email || null,
    telephone: validation.donnees.telephone || null,
    horaires: validation.donnees.horaires || null,
    updatedAt: new Date(),
  };

  const [sauvegardee] = existante
    ? await db
        .update(vitrineInformations)
        .set(valeurs)
        .where(eq(vitrineInformations.id, existante.id))
        .returning()
    : await db.insert(vitrineInformations).values(valeurs).returning();

  return NextResponse.json(sauvegardee);
}
