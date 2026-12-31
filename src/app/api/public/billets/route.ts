import { desc } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { billets } from "@/db/schema-metier";
import { verifierDroitApiPublique } from "@/lib/autorisation";
import {
  DEFAUT_ECRITURE,
  lireCorpsJson,
  verifierDebit,
} from "@/lib/limiteur-api-publique";
import { billetSchema, validerCorps } from "@/lib/validation";
import { declencherWebhook } from "@/lib/webhooks";

export async function GET(request: NextRequest) {
  const debit = verifierDebit(request, "public:billets:lecture");
  if (debit) return debit;

  const refus = await verifierDroitApiPublique(request, "billets", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(billets)
    .orderBy(desc(billets.dateAchat));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const debit = verifierDebit(
    request,
    "public:billets:ecriture",
    DEFAUT_ECRITURE,
  );
  if (debit) return debit;

  const refus = await verifierDroitApiPublique(request, "billets", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorpsJson(request);
  if (!lecture.ok) {
    return NextResponse.json(
      { error: lecture.message },
      { status: lecture.statut },
    );
  }

  const validation = validerCorps(billetSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [cree] = await db
    .insert(billets)
    .values({
      evenementId: validation.donnees.evenementId,
      contactId: validation.donnees.contactId ?? null,
      prix: validation.donnees.prix.toString(),
      source: validation.donnees.source ?? null,
    })
    .returning();

  await declencherWebhook("billets.cree", cree);

  return NextResponse.json(cree, { status: 201 });
}
