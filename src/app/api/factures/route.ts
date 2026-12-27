import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { factures } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { factureSchema, validerCorps } from "@/lib/validation";
import { calculerMontantsFacture } from "@/lib/facturation";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "factures", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(factures)
    .orderBy(desc(factures.createdAt));

  return NextResponse.json(liste);
}

// Crée un brouillon : pas de numéro affecté (voir src/lib/facturation.ts),
// librement modifiable/supprimable tant qu'il reste à ce statut.
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "factures", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(factureSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const tauxTva = d.tauxTva ?? 20;
  const montants = calculerMontantsFacture(d.lignes, tauxTva);

  const [cree] = await db
    .insert(factures)
    .values({
      contactId: d.contactId ?? null,
      evenementId: d.evenementId ?? null,
      lignes: d.lignes,
      tauxTva: String(tauxTva),
      dateEcheance: d.dateEcheance ?? null,
      ...montants,
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
