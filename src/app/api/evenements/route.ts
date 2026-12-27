import { NextRequest, NextResponse } from "next/server";
import { desc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { evenements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { evenementSchema, validerCorps } from "@/lib/validation";
import { notifier } from "@/lib/push";
import { validerEtPreparerChampsPersonnalises } from "@/lib/champs-personnalises";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "evenements", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(evenements)
    .where(isNull(evenements.supprimeLe))
    .orderBy(desc(evenements.date));

  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "evenements", "ecriture");
  if (refus) return refus;

  const corps = await request.json();
  const validation = validerCorps(evenementSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const champsPersonnalises = await validerEtPreparerChampsPersonnalises(
    "evenement",
    corps.champsPersonnalises,
  );
  if (!champsPersonnalises.succes) {
    return NextResponse.json(
      { error: champsPersonnalises.erreur },
      { status: 400 },
    );
  }

  const [cree] = await db
    .insert(evenements)
    .values({
      nom: validation.donnees.nom,
      date: validation.donnees.date,
      lieuId: validation.donnees.lieuId ?? null,
      champsPersonnalises: champsPersonnalises.donnees,
    })
    .returning();

  await notifier("billetterie", {
    titre: "Nouvel évènement",
    corps: cree.nom,
    url: `/evenements/${cree.id}`,
  });

  return NextResponse.json(cree, { status: 201 });
}
