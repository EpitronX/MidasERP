import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { reglementsConsommateurs } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { reglementConsommateurSchema, validerCorps } from "@/lib/validation";

const JOURS_RETRACTATION = 14;

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "reglementsConsommateurs", "lecture");
  if (refus) return refus;

  const liste = await db
    .select()
    .from(reglementsConsommateurs)
    .orderBy(desc(reglementsConsommateurs.dateVente));
  return NextResponse.json(liste);
}

// Choix D3 : uniquement les ventes à distance (billetterie en ligne,
// cotisations en ligne, store), jamais une vente sur place — la loi
// n'impose le droit de rétractation que pour la vente à distance ou hors
// établissement (art. L221-18 du code de la consommation).
export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "reglementsConsommateurs", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(reglementConsommateurSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const accepteExecutionImmediate = d.accepteExecutionImmediate ?? false;
  const dateVente = new Date();
  const delaiRetractationExpireLe = accepteExecutionImmediate
    ? null
    : new Date(dateVente.getTime() + JOURS_RETRACTATION * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

  const [cree] = await db
    .insert(reglementsConsommateurs)
    .values({
      type: d.type,
      contactId: d.contactId ?? null,
      referenceId: d.referenceId ?? null,
      montant: d.montant.toString(),
      dateVente,
      accepteExecutionImmediate,
      delaiRetractationExpireLe,
      statutRetractation: accepteExecutionImmediate ? null : "en_cours",
    })
    .returning();

  return NextResponse.json(cree, { status: 201 });
}
