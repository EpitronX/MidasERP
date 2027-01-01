import { desc } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { mouvements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { creerAvecAudit } from "@/lib/ecriture-auditee";
import { mouvementSchema, validerCorps } from "@/lib/validation";
import { creerEcritureDepuisMouvement } from "@/lib/ledger";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "mouvements", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(mouvements).orderBy(desc(mouvements.date));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "mouvements", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(mouvementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const cree = await creerAvecAudit(request, mouvements, "mouvements", {
    date: d.date,
    poste: d.poste,
    sens: d.sens,
    montant: d.montant.toString(),
    justificatif: d.justificatif ?? null,
    rapproche: d.rapproche ?? false,
    compteNum: d.compteNum ?? null,
    compteLib: d.compteLib ?? null,
    ...(d.compteTresorerieNum ? { compteTresorerieNum: d.compteTresorerieNum } : {}),
    ...(d.compteTresorerieLib ? { compteTresorerieLib: d.compteTresorerieLib } : {}),
    ...(d.journalCode ? { journalCode: d.journalCode } : {}),
    ...(d.journalLib ? { journalLib: d.journalLib } : {}),
    pieceDate: d.pieceDate ?? null,
    ecritureLib: d.ecritureLib ?? null,
  });

  // Écriture comptable automatique (non validée, non bloquante)
  try {
    await creerEcritureDepuisMouvement(cree.id);
  } catch (erreur) {
    console.error("Écriture ledger échouée (mouvement)", { mouvementId: cree.id, erreur });
  }

  return NextResponse.json(cree, { status: 201 });
}
