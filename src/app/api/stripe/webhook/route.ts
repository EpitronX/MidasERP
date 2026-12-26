import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import { calculerExpiration } from "@/lib/expiration-pages";
import { obtenirStripe } from "@/lib/stripe";

function joursValiditePages(): number | null {
  const valeur = process.env.PAGES_PUBLIQUES_EXPIRATION_JOURS;
  return valeur ? Number(valeur) : null;
}

// Appelé par Stripe (serveur à serveur, cf. CHEMINS_PUBLICS), jamais par un
// navigateur : l'authenticité vient de la signature Stripe, pas d'une
// session utilisateur. Prolonge réellement une page publique une fois le
// paiement de son renouvellement confirmé.
export async function POST(request: NextRequest) {
  const cleWebhook = process.env.STRIPE_WEBHOOK_SECRET;
  if (!cleWebhook) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET n'est pas défini" },
      { status: 500 },
    );
  }

  const signature = request.headers.get("stripe-signature");
  const corps = await request.text();

  let evenement: Stripe.Event;
  try {
    evenement = obtenirStripe().webhooks.constructEvent(corps, signature ?? "", cleWebhook);
  } catch {
    return NextResponse.json({ error: "Signature invalide" }, { status: 400 });
  }

  if (evenement.type === "checkout.session.completed") {
    const session = evenement.data.object as Stripe.Checkout.Session;
    const pagePubliqueId = session.metadata?.pagePubliqueId;

    if (pagePubliqueId) {
      await db
        .update(pagesPubliques)
        .set({ expireLe: calculerExpiration(joursValiditePages()) })
        .where(eq(pagesPubliques.id, pagePubliqueId));
    }
  }

  return NextResponse.json({ received: true });
}
