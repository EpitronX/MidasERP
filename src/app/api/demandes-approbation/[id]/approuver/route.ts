import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { demandesApprobation } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { obtenirSession } from "@/lib/autorisation";
import { appliquerDemandeApprobation } from "@/lib/approbation";

// Approuve une demande en attente : crée réellement l'entité visée
// (paiement, mouvement ou avoir de facture) à partir du payload déjà
// validé stocké à la demande, puis marque la demande "approuvee".
// Réservé à l'administrateur (droit "ecriture" sur demandesApprobation,
// voir MATRICE dans src/lib/autorisation.ts) : c'est la validation
// managériale du moteur d'approbation par seuil (D2).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "demandesApprobation", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const [demande] = await db
    .select()
    .from(demandesApprobation)
    .where(eq(demandesApprobation.id, id))
    .limit(1);

  if (!demande) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (demande.statut !== "en_attente") {
    return NextResponse.json(
      { error: "Cette demande a déjà été traitée." },
      { status: 409 },
    );
  }

  const entiteCreee = await appliquerDemandeApprobation(demande);

  await db
    .update(demandesApprobation)
    .set({
      statut: "approuvee",
      traiteParId: obtenirSession(request)?.userId,
      traiteLe: new Date(),
    })
    .where(eq(demandesApprobation.id, id));

  return NextResponse.json(entiteCreee);
}
