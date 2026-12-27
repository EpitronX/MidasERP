import { NextRequest, NextResponse } from "next/server";
import { desc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { billets } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { billetSchema, validerCorps } from "@/lib/validation";
import { notifier } from "@/lib/push";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "billets", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(billets)
    .where(isNull(billets.supprimeLe))
    .orderBy(desc(billets.dateAchat));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "billets", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(billetSchema, await request.json());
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

  await notifier("billetterie", {
    titre: "Nouveau billet vendu",
    corps: `Billet à ${cree.prix} € enregistré.`,
    url: `/billets/${cree.id}`,
  });

  return NextResponse.json(cree, { status: 201 });
}
