import { NextRequest, NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { diffusionPlateformes } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import {
  diffusionPlateformeSchema,
  lireCorps,
  validerCorps,
} from "@/lib/validation";

// Liste des plateformes de diffusion, paramétrable (D1) : un administrateur
// ajoute ou retire une plateforme ici plutôt que dans le code. Changer
// "obligatoire" ne touche jamais les lignes déjà créées pour un événement
// passé (voir src/lib/diffusion.ts).
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "diffusionPlateformes", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(diffusionPlateformes)
    .orderBy(asc(diffusionPlateformes.ordre), asc(diffusionPlateformes.nom));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "diffusionPlateformes", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(diffusionPlateformeSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [creee] = await db
    .insert(diffusionPlateformes)
    .values({
      nom: validation.donnees.nom,
      obligatoire: validation.donnees.obligatoire ?? true,
      ordre: validation.donnees.ordre ?? 0,
      actif: validation.donnees.actif ?? true,
    })
    .returning();

  return NextResponse.json(creee, { status: 201 });
}
