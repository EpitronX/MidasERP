import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { factures } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { facturePaiementSchema, validerCorps } from "@/lib/validation";

// Rapprochement d'un règlement sur une facture validée (appelé notamment
// par le portail externe de paiement, un chantier séparé) : incrémente
// montantRegle, jamais au-delà de montantTtc. Ne modifie ni le statut ni
// le verrouillage de la facture (le règlement est indépendant de
// l'émission d'un avoir).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "factures", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const validation = validerCorps(facturePaiementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const [facture] = await db
    .select()
    .from(factures)
    .where(eq(factures.id, id))
    .limit(1);

  if (!facture) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (facture.statut !== "validee") {
    return NextResponse.json(
      { error: "Seule une facture validée peut recevoir un règlement." },
      { status: 409 },
    );
  }

  const montantActuel = Number(facture.montantRegle);
  const montantTtc = Number(facture.montantTtc ?? 0);
  const nouveauMontantRegle = montantActuel + validation.donnees.montant;

  if (nouveauMontantRegle > montantTtc + 0.01) {
    return NextResponse.json(
      { error: "Ce règlement dépasserait le montant total de la facture." },
      { status: 409 },
    );
  }

  const [mise_a_jour] = await db
    .update(factures)
    .set({ montantRegle: nouveauMontantRegle.toFixed(2) })
    .where(eq(factures.id, id))
    .returning();

  return NextResponse.json(mise_a_jour);
}
