import { NextRequest, NextResponse } from "next/server";
import { isNull } from "drizzle-orm";
import { db } from "@/db";
import { financements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { financementSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "financements", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(financements).where(isNull(financements.supprimeLe));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "financements", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(financementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(financements)
    .values({
      organisme: d.organisme,
      montantDemande: d.montantDemande?.toString() ?? null,
      montantObtenu: d.montantObtenu?.toString() ?? null,
      statut: d.statut ?? "demande",
      alerte: d.alerte ?? false,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
