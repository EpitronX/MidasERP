import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import { verifierDroit } from "@/lib/autorisation";
import { calculerExpiration } from "@/lib/expiration-pages";
import { obtenirStripe, stripeConfigure } from "@/lib/stripe";

function joursValiditePages(): number | null {
  const valeur = process.env.PAGES_PUBLIQUES_EXPIRATION_JOURS;
  return valeur ? Number(valeur) : null;
}

function montantRenouvellementCentimes(): number | null {
  const valeur = process.env.STRIPE_RENOUVELLEMENT_MONTANT_CENTIMES;
  return valeur ? Number(valeur) : null;
}

// Au palier gratuit (expiration configurée) : si Stripe et un montant sont
// configurés, le renouvellement passe par un paiement (Stripe Checkout,
// confirmé ensuite par /api/stripe/webhook qui prolonge réellement la
// page). Sinon, comportement précédent : renouvellement gratuit immédiat
// (pas de moyen de paiement configuré, ou page sans expiration).
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "pagesPubliques", "ecriture");
  if (refus) return refus;

  const { id } = await params;
  const montant = montantRenouvellementCentimes();

  if (stripeConfigure() && montant) {
    const [page] = await db
      .select({ id: pagesPubliques.id, titre: pagesPubliques.titre })
      .from(pagesPubliques)
      .where(eq(pagesPubliques.id, id))
      .limit(1);

    if (!page) {
      return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    }

    const origine = `https://${request.headers.get("host")}`;
    const session = await obtenirStripe().checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: process.env.STRIPE_RENOUVELLEMENT_DEVISE || "eur",
            product_data: {
              name: `Renouvellement de la page publique "${page.titre}"`,
            },
            unit_amount: montant,
          },
          quantity: 1,
        },
      ],
      metadata: { pagePubliqueId: page.id },
      success_url: `${origine}/pages-publiques/${page.id}?renouvellement=en_cours`,
      cancel_url: `${origine}/pages-publiques/${page.id}?renouvellement=annule`,
    });

    return NextResponse.json({ url: session.url });
  }

  const [mis_a_jour] = await db
    .update(pagesPubliques)
    .set({ expireLe: calculerExpiration(joursValiditePages()) })
    .where(eq(pagesPubliques.id, id))
    .returning();

  if (!mis_a_jour) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  return NextResponse.json(mis_a_jour);
}
