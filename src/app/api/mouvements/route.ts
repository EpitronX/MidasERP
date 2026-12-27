import { NextRequest, NextResponse } from "next/server";
import { desc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { mouvements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { mouvementSchema, validerCorps } from "@/lib/validation";
import { depasseSeuil, obtenirSeuilActif, creerDemandeApprobation } from "@/lib/approbation";
import { obtenirSession } from "@/lib/autorisation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "mouvements", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(mouvements)
    .where(isNull(mouvements.supprimeLe))
    .orderBy(desc(mouvements.date));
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

  const seuil = await obtenirSeuilActif();
  if (depasseSeuil(d.montant, seuil)) {
    const demande = await creerDemandeApprobation(
      "mouvement",
      d.montant,
      d,
      obtenirSession(request)?.userId ?? null,
    );
    return NextResponse.json(demande, { status: 202 });
  }

  const [cree] = await db
    .insert(mouvements)
    .values({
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
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
