import { desc } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { creerLignesDiffusionPourEvenement } from "@/lib/diffusion";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { notifier } from "@/lib/push";
import { clauseResponsable } from "@/lib/rls";
import { evenementSchema, lireCorps, validerCorps } from "@/lib/validation";
import { declencherWebhook } from "@/lib/webhooks";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "evenements", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(evenements)
    .where(clauseResponsable(obtenirSession(request), evenements.responsableId))
    .orderBy(desc(evenements.date));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "evenements", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(evenementSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const cree = await creerAvecAudit(request, evenements, "evenements", {
    nom: validation.donnees.nom,
    date: validation.donnees.date,
    lieuId: validation.donnees.lieuId ?? null,
    responsableId: validation.donnees.responsableId ?? null,
  });

  await creerLignesDiffusionPourEvenement(cree.id);

  await notifier("billetterie", {
    titre: "Nouvel évènement",
    corps: cree.nom,
    url: `/evenements/${cree.id}`,
  });

  await declencherWebhook("evenements.cree", cree);

  return NextResponse.json(cree, { status: 201 });
}
