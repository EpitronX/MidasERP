import { type NextRequest, NextResponse } from "next/server";
import { obtenirStripe, stripeConfigure } from "@/lib/stripe";
import { validerCorps } from "@/lib/validation";
import { z } from "zod";

// Schéma pour la création d'une session Checkout don public.
const donCheckoutSchema = z.object({
  // Montant en euros (ex. 50.00) — converti en centimes côté serveur.
  montant: z.number().positive("Le montant doit être positif"),
  // Identifiant du donateur si connu (optionnel, don anonyme possible).
  donateurId: z.string().uuid().nullable().optional(),
  // Commentaire optionnel.
  commentaire: z.string().trim().max(1000).nullable().optional(),
});

// Crée une session Stripe Checkout pour un don (mode "payment", paiement unique).
// Accessible sans authentification depuis la page de dons publique.
// La confirmation réelle (création du don) se fait exclusivement par le webhook
// signé /api/stripe/webhook (checkout.session.completed avec metadata.type === "don"),
// jamais par cette route.
export async function POST(request: NextRequest) {
  // Lecture et validation du corps.
  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const validation = validerCorps(donCheckoutSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const { montant, donateurId, commentaire } = validation.donnees;

  // Dégradation propre si Stripe n'est pas configuré (règle projet D13).
  if (!stripeConfigure()) {
    return NextResponse.json(
      { error: "Paiement non configuré (STRIPE_SECRET_KEY absent)" },
      { status: 503 },
    );
  }

  const montantCentimes = Math.round(montant * 100);
  const origine = `https://${request.headers.get("host")}`;

  try {
    const session = await obtenirStripe().checkout.sessions.create({
      mode: "payment",
      // On autorise carte + prélèvement SEPA (décision thread, comme cotisations).
      allowed_payment_method_types: ["card", "sepa_debit"],
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name: "Don à l'association",
              description: commentaire ?? undefined,
            },
            unit_amount: montantCentimes,
          },
          quantity: 1,
        },
      ],
      // Métadonnées critiques pour le webhook : type, montant, donateurId, commentaire.
      metadata: {
        type: "don",
        montant: montantCentimes.toString(),
        donateurId: donateurId ?? "",
        commentaire: commentaire ?? "",
      },
      success_url: `${origine}/dons?paiement=en_cours`,
      cancel_url: `${origine}/dons?paiement=annule`,
    });

    return NextResponse.json({ url: session.url });
  } catch (erreur) {
    console.error("Erreur création session Stripe don:", erreur);
    return NextResponse.json(
      { error: "Impossible de créer la session de paiement" },
      { status: 500 },
    );
  }
}