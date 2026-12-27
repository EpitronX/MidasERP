import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { cotisations, relevesBancairesLignes } from "@/db/schema-metier";
import { verifierDroit, obtenirSession } from "@/lib/autorisation";
import { rapprochementLigneSchema, validerCorps } from "@/lib/validation";

// Rapprochement manuel d'une ligne (jamais automatique, voir
// src/lib/rapprochement-bancaire.ts) : passage à "rapproche" avec
// exactement un lien (cotisation, don ou référence de facture libre), ou à
// "ignoree" (virement interne, etc.), ou retour à "a_rapprocher".
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "relevesBancaires", "ecriture");
  if (refus) return refus;
  const session = obtenirSession(request);

  const { id } = await params;

  const validation = validerCorps(rapprochementLigneSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const d = validation.donnees;

  const [mis_a_jour] = await db
    .update(relevesBancairesLignes)
    .set({
      statutRapprochement: d.statut,
      cotisationId: d.statut === "rapproche" ? d.cotisationId || null : null,
      donId: d.statut === "rapproche" ? d.donId || null : null,
      referenceFacture: d.statut === "rapproche" ? d.referenceFacture || null : null,
      rapprocheParId: d.statut === "rapproche" ? session?.userId ?? null : null,
      rapprocheLe: d.statut === "rapproche" ? new Date() : null,
    })
    .where(eq(relevesBancairesLignes.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  // Si rapproché à une cotisation, on la marque payée (si elle ne l'est
  // pas déjà) : c'est le rapprochement bancaire lui-même qui fait foi de la
  // date de paiement, pas une saisie manuelle séparée.
  if (d.statut === "rapproche" && d.cotisationId) {
    await db
      .update(cotisations)
      .set({ datePaiement: mis_a_jour.dateOperation })
      .where(eq(cotisations.id, d.cotisationId));
  }

  return NextResponse.json(mis_a_jour);
}
