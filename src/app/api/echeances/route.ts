import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { echeances } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { echeanceSchema, validerCorps } from "@/lib/validation";
import { notifier } from "@/lib/push";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "echeances", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(echeances)
    .orderBy(desc(echeances.dateEcheance));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "echeances", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(echeanceSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(echeances)
    .values({
      libelle: d.libelle,
      dateEcheance: d.dateEcheance,
      montant: d.montant?.toString() ?? null,
      alerte: d.alerte ?? false,
      sens: d.sens ?? "sortie",
      recurrence: d.recurrence ?? null,
      actif: d.actif ?? true,
    })
    .returning();

  if (cree.alerte) {
    await notifier("financier", {
      titre: "Nouvelle échéance",
      corps: cree.libelle,
      url: `/echeances/${cree.id}`,
    });
  }

  return NextResponse.json(cree, { status: 201 });
}
