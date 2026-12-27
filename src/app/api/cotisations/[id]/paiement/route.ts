import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adherents, contacts, cotisations } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { obtenirStripe, stripeConfigure } from "@/lib/stripe";

// Génère un lien de paiement Stripe (carte + prélèvement SEPA, décision
// prise en thread) pour un appel à cotisation. Déclenché par un membre de
// l'équipe depuis la fiche cotisation : le lien renvoyé est ensuite
// transmis à l'adhérent par le canal de son choix (e-mail, WhatsApp...),
// aucun envoi automatique n'est fait ici (lacune à signaler, voir PR).
// La confirmation du règlement (passage en "payée") se fait par
// /api/stripe/webhook, jamais par cette route elle-même.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "cotisations", "ecriture");
  if (refus) return refus;

  if (!stripeConfigure()) {
    return NextResponse.json(
      { error: "Le paiement en ligne n'est pas configuré (STRIPE_SECRET_KEY absent)." },
      { status: 500 },
    );
  }

  const { id } = await params;
  const [cotisation] = await db
    .select({
      id: cotisations.id,
      annee: cotisations.annee,
      montant: cotisations.montant,
      datePaiement: cotisations.datePaiement,
      adherentNom: contacts.nom,
    })
    .from(cotisations)
    .leftJoin(adherents, eq(cotisations.adherentId, adherents.id))
    .leftJoin(contacts, eq(adherents.contactId, contacts.id))
    .where(eq(cotisations.id, id))
    .limit(1);

  if (!cotisation) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }
  if (cotisation.datePaiement) {
    return NextResponse.json(
      { error: "Cette cotisation est déjà marquée payée." },
      { status: 409 },
    );
  }

  const origine = `https://${request.headers.get("host")}`;
  const session = await obtenirStripe().checkout.sessions.create({
    mode: "payment",
    allowed_payment_method_types: ["card", "sepa_debit"],
    line_items: [
      {
        price_data: {
          currency: "eur",
          product_data: {
            name: `Cotisation ${cotisation.annee}${cotisation.adherentNom ? ` — ${cotisation.adherentNom}` : ""}`,
          },
          unit_amount: Math.round(Number(cotisation.montant) * 100),
        },
        quantity: 1,
      },
    ],
    metadata: { type: "cotisation", cotisationId: cotisation.id },
    success_url: `${origine}/cotisations/${cotisation.id}?paiement=en_cours`,
    cancel_url: `${origine}/cotisations/${cotisation.id}?paiement=annule`,
  });

  return NextResponse.json({ url: session.url });
}
