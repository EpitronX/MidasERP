import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { evenementSchema, validerCorps } from "@/lib/validation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { notifier } from "@/lib/push";
import { declencherWebhook } from "@/lib/webhooks";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "evenements", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(evenements)
    .orderBy(desc(evenements.date));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "evenements", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(evenementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const cree = await creerAvecAudit(request, evenements, "evenements", {
    nom: validation.donnees.nom,
    date: validation.donnees.date,
    lieuId: validation.donnees.lieuId ?? null,
  });

  await notifier("billetterie", {
    titre: "Nouvel évènement",
    corps: cree.nom,
    url: `/evenements/${cree.id}`,
  });

  await declencherWebhook("evenements.cree", cree);

  return NextResponse.json(cree, { status: 201 });
}
