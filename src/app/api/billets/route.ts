import { count, desc } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { billets } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { lirePagination } from "@/lib/pagination";
import { notifier } from "@/lib/push";
import { billetSchema, lireCorps, validerCorps } from "@/lib/validation";
import { declencherWebhook } from "@/lib/webhooks";
import { avecIdempotence } from "@/lib/idempotence";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "billets", "lecture");
  if (refus) return refus;

  const pagination = lirePagination(request.nextUrl.searchParams);
  if (!pagination.ok) {
    return NextResponse.json({ error: pagination.erreur }, { status: 400 });
  }

  if (pagination.pagination.mode === "tout") {
    const liste = await db.select().from(billets).orderBy(desc(billets.dateAchat));
    return NextResponse.json(liste);
  }

  const { page, limit, offset } = pagination.pagination;
  const [liste, [{ valeur: total }]] = await Promise.all([
    db
      .select()
      .from(billets)
      .orderBy(desc(billets.dateAchat))
      .limit(limit)
      .offset(offset),
    db.select({ valeur: count() }).from(billets),
  ]);

  return NextResponse.json({ data: liste, total: Number(total), page, limit });
}

async function postBillet(request: NextRequest) {
  const refus = verifierDroit(request, "billets", "ecriture");
  if (refus) return refus;

  const lecture = await lireCorps(request);
  if (!lecture.ok) {
    return NextResponse.json({ error: lecture.erreur }, { status: lecture.statut });
  }

  const validation = validerCorps(billetSchema, lecture.corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const cree = await creerAvecAudit(request, billets, "billets", {
    evenementId: validation.donnees.evenementId,
    contactId: validation.donnees.contactId ?? null,
    prix: validation.donnees.prix.toString(),
    source: validation.donnees.source ?? null,
  });

  await notifier("billetterie", {
    titre: "Nouveau billet vendu",
    corps: `Billet à ${cree.prix} € enregistré.`,
    url: `/billets/${cree.id}`,
  });

  await declencherWebhook("billets.cree", cree);

  return NextResponse.json(cree, { status: 201 });
}

export const POST = avecIdempotence(postBillet, { requis: true });
