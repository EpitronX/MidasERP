import { NextRequest, NextResponse } from "next/server";
import { isNull } from "drizzle-orm";
import { db } from "@/db";
import { paiements } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { paiementSchema, validerCorps } from "@/lib/validation";
import { notifierGroupesWhatsapp } from "@/lib/whatsapp";

export async function GET(request: NextRequest) {
  const refus = verifierDroit(request, "paiements", "lecture");
  if (refus) return refus;

  const liste = await db.select().from(paiements).where(isNull(paiements.supprimeLe));
  return NextResponse.json(liste);
}

export async function POST(request: NextRequest) {
  const refus = verifierDroit(request, "paiements", "ecriture");
  if (refus) return refus;

  const validation = validerCorps(paiementSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  const d = validation.donnees;
  const [cree] = await db
    .insert(paiements)
    .values({
      evenementId: d.evenementId ?? null,
      artisteId: d.artisteId ?? null,
      role: d.role ?? null,
      montantSaisi: d.montantSaisi?.toString() ?? null,
      montantCalcule: d.montantCalcule?.toString() ?? null,
      factureRecue: d.factureRecue ?? false,
      referenceFacture: d.referenceFacture ?? null,
      dateVersement: d.dateVersement ?? null,
    })
    .returning();

  if (!cree.factureRecue) {
    // D-WA3 "Essentiel" : seul signal réel aujourd'hui pour approcher
    // "paiement en attente", faute d'un statut de validation dédié (ce
    // chantier a été remis à plus tard, cf. décision D5 du 24/12/2026).
    notifierGroupesWhatsapp(
      "paiement_sans_facture",
      `Nouveau paiement enregistré sans facture reçue${
        cree.role ? ` (${cree.role})` : ""
      }.`,
    ).catch((erreur) => console.error("Notification WhatsApp échouée", erreur));
  }

  return NextResponse.json(cree, { status: 201 });
}
