import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tamponsOrganisation } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { tamponOrganisationSchema, validerCorps } from "@/lib/validation";
import { DOSSIER_TAMPONS } from "@/lib/documents-stockage";

// Une seule ligne (singleton), créée à la demande comme
// vitrineInformations. Ne renvoie jamais le contenu des images en base64
// (seulement leur présence) : la prévisualisation passe par les fichiers
// eux-mêmes, servis par /api/tampon-organisation/[type].
async function obtenirOuCreerLigne() {
  const [existante] = await db.select().from(tamponsOrganisation).limit(1);
  if (existante) return existante;
  const [creee] = await db.insert(tamponsOrganisation).values({}).returning();
  return creee;
}

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "tamponsOrganisation", "lecture");
  if (refus) return refus;

  const ligne = await obtenirOuCreerLigne();
  return NextResponse.json({
    id: ligne.id,
    cachetConfigure: Boolean(ligne.cachetCheminFichier),
    cachetAjouteLe: ligne.cachetAjouteLe,
    signatureConfiguree: Boolean(ligne.signatureCheminFichier),
    signatureAjouteeLe: ligne.signatureAjouteeLe,
  });
}

function decoderBase64Png(valeur: string): Buffer {
  const donnees = valeur.includes(",") ? valeur.split(",")[1] : valeur;
  return Buffer.from(donnees, "base64");
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "tamponsOrganisation", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(tamponOrganisationSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const { cachetBase64, signatureBase64 } = validation.donnees;
  if (!cachetBase64 && !signatureBase64) {
    return NextResponse.json(
      { error: "Aucune image fournie (cachet ou signature)" },
      { status: 400 },
    );
  }

  await mkdir(DOSSIER_TAMPONS, { recursive: true });
  const ligne = await obtenirOuCreerLigne();
  const maintenant = new Date();

  const miseAJour: Record<string, unknown> = { updatedAt: maintenant };

  if (cachetBase64) {
    const nomFichier = `${randomUUID()}.png`;
    await writeFile(
      path.join(DOSSIER_TAMPONS, nomFichier),
      decoderBase64Png(cachetBase64),
    );
    miseAJour.cachetCheminFichier = nomFichier;
    miseAJour.cachetAjouteLe = maintenant;
  }
  if (signatureBase64) {
    const nomFichier = `${randomUUID()}.png`;
    await writeFile(
      path.join(DOSSIER_TAMPONS, nomFichier),
      decoderBase64Png(signatureBase64),
    );
    miseAJour.signatureCheminFichier = nomFichier;
    miseAJour.signatureAjouteeLe = maintenant;
  }

  await db
    .update(tamponsOrganisation)
    .set(miseAJour)
    .where(eq(tamponsOrganisation.id, ligne.id));

  return NextResponse.json({
    id: ligne.id,
    cachetConfigure: Boolean(miseAJour.cachetCheminFichier ?? ligne.cachetCheminFichier),
    signatureConfiguree: Boolean(
      miseAJour.signatureCheminFichier ?? ligne.signatureCheminFichier,
    ),
  });
}
