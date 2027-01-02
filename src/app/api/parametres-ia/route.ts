import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parametresIa } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { validerCorps } from "@/lib/validation";

// Singleton : une seule ligne de réglage pour tout le conteneur (voir
// src/db/schema-metier.ts, table parametres_ia). Créée à la demande.
const parametresIaSchema = z.object({
  actif: z.boolean(),
});

type ParametresIaReponse = {
  id: string | null;
  actif: boolean;
  misAJourLe: Date | null;
  misAJourParId: string | null;
};

async function lireParametresIa(): Promise<ParametresIaReponse> {
  const [ligne] = await db.select().from(parametresIa).limit(1);
  if (ligne) {
    return {
      id: ligne.id,
      actif: ligne.actif,
      misAJourLe: ligne.misAJourLe,
      misAJourParId: ligne.misAJourParId,
    };
  }
  return { id: null, actif: true, misAJourLe: null, misAJourParId: null };
}

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "copiloteIa", "lecture");
  if (refus) return refus;
  const parametres = await lireParametresIa();
  return NextResponse.json(parametres);
}

export async function PATCH(request: NextRequest) {
  const refus = verifierDroit(request, "copiloteIa", "ecriture");
  if (refus) return refus;

  const session = obtenirSession(request);
  const validation = validerCorps(parametresIaSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const utilisateurId = session?.userId ?? null;
  const [existant] = await db
    .select({ id: parametresIa.id })
    .from(parametresIa)
    .limit(1);

  if (existant) {
    const [misAJour] = await db
      .update(parametresIa)
      .set({
        actif: validation.donnees.actif,
        misAJourLe: new Date(),
        misAJourParId: utilisateurId,
      })
      .where(eq(parametresIa.id, existant.id))
      .returning();
    return NextResponse.json(misAJour);
  }

  const [cree] = await db
    .insert(parametresIa)
    .values({
      actif: validation.donnees.actif,
      misAJourParId: utilisateurId,
    })
    .returning();
  return NextResponse.json(cree);
}
