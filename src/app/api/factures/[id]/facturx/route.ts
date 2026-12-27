import { NextRequest, NextResponse } from "next/server";
import { verifierDroit } from "@/lib/autorisation";
import { construirePdfFacture } from "@/lib/facture-pdf-service";

// Télécharge le PDF Factur-X (facture ou avoir) une fois verrouillé.
// Refusé sur un brouillon : pas de numéro légal, donc rien à délivrer.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "factures", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const resultat = await construirePdfFacture(id);

  if (!resultat.succes) {
    const statut = resultat.erreur === "Facture introuvable." ? 404 : 409;
    return NextResponse.json({ error: resultat.erreur }, { status: statut });
  }

  return new NextResponse(Buffer.from(resultat.pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${resultat.numero}.pdf"`,
    },
  });
}
