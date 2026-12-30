import { desc } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { echeances } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { notifier } from "@/lib/push";
import { echeanceSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "echeances", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(echeances).orderBy(desc(echeances.dateEcheance));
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
  const cree = await creerAvecAudit(request, echeances, "echeances", {
    libelle: d.libelle,
    dateEcheance: d.dateEcheance,
    montant: d.montant?.toString() ?? null,
    alerte: d.alerte ?? false,
    // T-041 : champs du prévisionnel, alignés sur les défauts du schema
    // (schema-metier.ts) si le client ne les envoie pas.
    sens: d.sens ?? "sortie",
    recurrence: d.recurrence ?? null,
    actif: d.actif ?? true,
  });

  if (cree.alerte) {
    await notifier("financier", {
      titre: "Nouvelle échéance",
      corps: cree.libelle,
      url: `/echeances/${cree.id}`,
    });
  }

  return NextResponse.json(cree, { status: 201 });
}
