import { count, desc } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { creerLignesDiffusionPourEvenement } from "@/lib/diffusion";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { lirePagination } from "@/lib/pagination";
import { notifier } from "@/lib/push";
import { clauseResponsable } from "@/lib/rls";
import { evenementSchema, lireCorps, validerCorps } from "@/lib/validation";
import { declencherWebhook } from "@/lib/webhooks";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "evenements", "lecture");
  if (refus) return refus;

  const pagination = lirePagination(request.nextUrl.searchParams);
  if (!pagination.ok) {
    return NextResponse.json({ error: pagination.erreur }, { status: 400 });
  }

  const where = clauseResponsable(
    obtenirSession(request),
    evenements.responsableId,
  );

  if (pagination.pagination.mode === "tout") {
    const liste = await db
      .select()
      .from(evenements)
      .where(where)
      .orderBy(desc(evenements.date));

    return NextResponse.json(liste);
  }

  const { page, limit, offset } = pagination.pagination;
  const [liste, [{ valeur: total }]] = await Promise.all([
    db
      .select()
      .from(evenements)
      .where(where)
      .orderBy(desc(evenements.date))
      .limit(limit)
      .offset(offset),
    db.select({ valeur: count() }).from(evenements).where(where),
  ]);

  return NextResponse.json({ data: liste, total: Number(total), page, limit });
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
    capacite: validation.donnees.capacite ?? null,
    responsableId: validation.donnees.responsableId ?? null,
  });

  await creerLignesDiffusionPourEvenement(cree.id);

  await notifier("billetterie", {
    titre: "Nouvel événement",
    corps: cree.nom,
    url: `/evenements/${cree.id}`,
  });

  await declencherWebhook("evenements.cree", cree);

  return NextResponse.json(cree, { status: 201 });
}
