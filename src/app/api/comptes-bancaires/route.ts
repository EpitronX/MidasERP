import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { comptesBancaires } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { compteBancaireSchema, validerCorps } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "comptesBancaires", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(comptesBancaires);
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "comptesBancaires", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(compteBancaireSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(comptesBancaires)
    .values({
      nom: d.nom,
      ibanMasque: d.ibanMasque ?? null,
      estCompteReserve: d.estCompteReserve ?? false,
      actif: d.actif ?? true,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
