import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parametresPaiements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { chiffrer, dechiffrer } from "@/lib/chiffrement";
import { parametresPaiementsSchema, validerCorps } from "@/lib/validation";

type Masque = { configure: boolean; indice: string | null };

// Les secrets sont chiffrés au repos (AES-256-GCM, CHIFFREMENT_CLE) et ne
// sont jamais renvoyés en clair : seuls un indicateur "configuré" et les
// 4 derniers caractères en clair sont exposés à l'écran.
async function masquer(chiffre: string | null): Promise<Masque> {
  if (!chiffre) return { configure: false, indice: null };
  try {
    const clair = await dechiffrer(chiffre);
    return { configure: true, indice: clair.slice(-4) };
  } catch {
    return { configure: true, indice: null };
  }
}

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "parametresPaiements", "lecture");
  if (refus) return refus;

  const [ligne] = await db.select().from(parametresPaiements).limit(1);
  if (!ligne) return NextResponse.json(null);

  return NextResponse.json({
    stripeClePublique: ligne.stripeClePublique,
    stripeCleSecrete: await masquer(ligne.stripeCleSecrete),
    stripeWebhookSecret: await masquer(ligne.stripeWebhookSecret),
    helloassoClientId: ligne.helloassoClientId,
    helloassoClientSecret: await masquer(ligne.helloassoClientSecret),
    helloassoOrganisationSlug: ligne.helloassoOrganisationSlug,
  });
}

export async function PUT(request: NextRequest) {
  const refus = verifierDroit(request, "parametresPaiements", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(parametresPaiementsSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const d = validation.donnees;

  const [existante] = await db.select().from(parametresPaiements).limit(1);

  // Un champ secret laissé vide dans le formulaire garde la valeur déjà
  // enregistrée (le GET ne renvoie jamais le secret en clair, donc le
  // formulaire ne peut pas le reposter tel quel).
  const valeurs = {
    stripeClePublique: d.stripeClePublique || null,
    stripeCleSecrete: d.stripeCleSecrete
      ? await chiffrer(d.stripeCleSecrete)
      : existante?.stripeCleSecrete || null,
    stripeWebhookSecret: d.stripeWebhookSecret
      ? await chiffrer(d.stripeWebhookSecret)
      : existante?.stripeWebhookSecret || null,
    helloassoClientId: d.helloassoClientId || null,
    helloassoClientSecret: d.helloassoClientSecret
      ? await chiffrer(d.helloassoClientSecret)
      : existante?.helloassoClientSecret || null,
    helloassoOrganisationSlug: d.helloassoOrganisationSlug || null,
    updatedAt: new Date(),
  };

  const [sauvegardee] = existante
    ? await db
        .update(parametresPaiements)
        .set(valeurs)
        .where(eq(parametresPaiements.id, existante.id))
        .returning()
    : await db.insert(parametresPaiements).values(valeurs).returning();

  return NextResponse.json({
    stripeClePublique: sauvegardee.stripeClePublique,
    stripeCleSecrete: await masquer(sauvegardee.stripeCleSecrete),
    stripeWebhookSecret: await masquer(sauvegardee.stripeWebhookSecret),
    helloassoClientId: sauvegardee.helloassoClientId,
    helloassoClientSecret: await masquer(sauvegardee.helloassoClientSecret),
    helloassoOrganisationSlug: sauvegardee.helloassoOrganisationSlug,
  });
}
