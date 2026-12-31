import { desc } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import { verifierDroitApiPublique } from "@/lib/autorisation";
import {
  DEFAUT_ECRITURE,
  lireCorpsJson,
  verifierDebit,
} from "@/lib/limiteur-api-publique";
import { evenementSchema, validerCorps } from "@/lib/validation";
import { declencherWebhook } from "@/lib/webhooks";

// API publique (D1-D5) : authentifiée par jeton Bearer (scopes
// "evenements:lecture"/"evenements:ecriture"), jamais par session.
// Mêmes schémas et mêmes tables que la route interne /api/evenements,
// qui reste réservée à la session cookie.
export async function GET(request: NextRequest) {
  const debit = verifierDebit(request, "public:evenements:lecture");
  if (debit) return debit;

  const refus = await verifierDroitApiPublique(request, "evenements", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(evenements)
    .orderBy(desc(evenements.date));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const debit = verifierDebit(
    request,
    "public:evenements:ecriture",
    DEFAUT_ECRITURE,
  );
  if (debit) return debit;

  const refus = await verifierDroitApiPublique(request, "evenements", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorpsJson(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.message },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(evenementSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(evenements)
    .values({
      nom: validation.donnees.nom,
      date: validation.donnees.date,
      lieuId: validation.donnees.lieuId ?? null,
    })
    .returning();

  await declencherWebhook("evenements.cree", cree);

  return NextResponse.json(cree, { status: 201 });
}
