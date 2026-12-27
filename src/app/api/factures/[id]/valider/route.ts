import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { factures } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { prochainNumeroFacture } from "@/lib/facturation";
import { utilisateurConnecteId } from "../route";

// Passage brouillon -> validee : seul point d'affectation du numéro
// (série "facture"), après quoi la facture est verrouillée (voir
// PATCH/DELETE dans [id]/route.ts, qui refusent toute modification passé
// ce statut).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "factures", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const [existante] = await db
    .select()
    .from(factures)
    .where(eq(factures.id, id))
    .limit(1);

  if (!existante) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (existante.statut !== "brouillon") {
    return NextResponse.json(
      { error: "Seul un brouillon peut être validé." },
      { status: 409 },
    );
  }
  if (!existante.contactId) {
    return NextResponse.json(
      { error: "Un destinataire (contact) est requis avant validation." },
      { status: 400 },
    );
  }

  const maintenant = new Date();
  const numero = await prochainNumeroFacture("facture", maintenant.getFullYear());

  const [validee] = await db
    .update(factures)
    .set({
      statut: "validee",
      numero,
      dateEmission: maintenant.toISOString().slice(0, 10),
      valideeLe: maintenant,
      valideeParId: utilisateurConnecteId(request),
    })
    .where(eq(factures.id, id))
    .returning();

  return NextResponse.json(validee);
}
