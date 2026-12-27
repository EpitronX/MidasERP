import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { and, desc, eq, lt, or } from "drizzle-orm";
import { db } from "@/db";
import { mouvements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { mouvementSchema, validerCorps } from "@/lib/validation";
import {
  decoderCurseur,
  encoderCurseur,
  lireLimite,
} from "@/lib/pagination-curseur";
import { TAG_KPIS_PILOTAGE } from "@/lib/cache-tags";

// Pagination par curseur sur date (tri décroissant, id en départage) : voir
// src/lib/pagination-curseur.ts.
export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "mouvements", "lecture");
  if (refus) return refus;

  const { searchParams } = new URL(request.url);
  const limite = lireLimite(searchParams);
  const curseurBrut = searchParams.get("curseur");
  const curseur = curseurBrut ? decoderCurseur(curseurBrut) : null;

  const condition = curseur
    ? or(
        lt(mouvements.date, curseur.valeur),
        and(eq(mouvements.date, curseur.valeur), lt(mouvements.id, curseur.id)),
      )
    : undefined;

  const page = await db
    .select()
    .from(mouvements)
    .where(condition)
    .orderBy(desc(mouvements.date), desc(mouvements.id))
    .limit(limite + 1);

  const aPlus = page.length > limite;
  const items = page.slice(0, limite);
  const dernier = items.at(-1);
  const curseurSuivant =
    aPlus && dernier
      ? encoderCurseur({ valeur: dernier.date, id: dernier.id })
      : null;

  return NextResponse.json({ items, curseurSuivant });
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "mouvements", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(mouvementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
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

  revalidateTag(TAG_KPIS_PILOTAGE, { expire: 0 });

  return NextResponse.json(cree, { status: 201 });
}
