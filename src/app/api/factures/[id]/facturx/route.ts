import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { factures, contacts, parametresFacturation } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { genererPdfFacturX } from "@/lib/facturx-pdf";
import type { LigneFacture } from "@/lib/facturation";

// Télécharge le PDF Factur-X (facture ou avoir) une fois verrouillé.
// Refusé sur un brouillon : pas de numéro légal, donc rien à délivrer.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "factures", "lecture");
  if (refus) return refus;

  const { id } = await params;
  const [facture] = await db
    .select()
    .from(factures)
    .where(eq(factures.id, id))
    .limit(1);

  if (!facture) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (facture.statut === "brouillon" || !facture.numero) {
    return NextResponse.json(
      { error: "Cette facture n'est pas encore validée." },
      { status: 409 },
    );
  }

  const [destinataire] = facture.contactId
    ? await db
        .select({ nom: contacts.nom })
        .from(contacts)
        .where(eq(contacts.id, facture.contactId))
        .limit(1)
    : [];

  const [parametres] = await db.select().from(parametresFacturation).limit(1);

  const pdf = await genererPdfFacturX({
    numero: facture.numero,
    estAvoir: facture.statut === "avoir",
    dateEmission: facture.dateEmission ?? new Date().toISOString().slice(0, 10),
    emetteur: { nom: parametres?.nomEmetteur || "Association (à configurer)" },
    destinataire: { nom: destinataire?.nom ?? "Destinataire inconnu" },
    lignes: facture.lignes as LigneFacture[],
    montants: {
      montantHt: facture.montantHt ?? "0.00",
      montantTva: facture.montantTva ?? "0.00",
      montantTtc: facture.montantTtc ?? "0.00",
    },
    tauxTva: Number(facture.tauxTva),
  });

  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${facture.numero}.pdf"`,
    },
  });
}
