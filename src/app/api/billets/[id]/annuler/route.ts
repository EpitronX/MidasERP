import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { annulerBilletEtPromouvoir } from "@/lib/billetterie-anti-surreservation";

/**
 * Annulation d'un billet (statut "annule", pas de suppression) qui promeut
 * automatiquement le premier billet en liste d'attente de l'événement s'il
 * y en a un. À utiliser à la place de DELETE /api/billets/:id dès qu'une
 * jauge de remplissage est configurée sur l'événement (voir
 * src/lib/billetterie-anti-surreservation.ts) ; DELETE reste disponible
 * pour corriger une saisie erronée sans jouer la promotion.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "billets", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  const resultat = await annulerBilletEtPromouvoir(id);

  if (!resultat) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(resultat);
}
