import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifierDroit } from "@/lib/autorisation";
import { validerCorps } from "@/lib/validation";
import { planifierEnvoiFacturesLot } from "@/lib/taches-metier";

const corpsSchema = z.object({
  factureIds: z.array(z.string().uuid()).min(1),
});

// Planifie l'envoi par e-mail d'une ou plusieurs factures (à l'unité ou
// par lots, voir facture-liste-actions.tsx). Répond tout de suite : le
// worker traite l'envoi en différé (brique 1, file d'attente pg-boss).
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "factures", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(corpsSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  await planifierEnvoiFacturesLot(validation.donnees.factureIds);

  return NextResponse.json(
    { planifiees: validation.donnees.factureIds.length },
    { status: 202 },
  );
}
