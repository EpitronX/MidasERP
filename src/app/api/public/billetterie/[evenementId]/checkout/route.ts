import { and, eq, sql } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { billets, evenements } from "@/db/schema-metier";
import { obtenirStripe, stripeConfigure } from "@/lib/stripe";
import { validerCorps } from "@/lib/validation";
import { z } from "zod";

// Schéma pour la création d'une session Checkout billetterie publique.
const billetterieCheckoutSchema = z.object({
  // Prix en euros (ex. 25.50) — converti en centimes côté serveur.
  prix: z.number().positive("Le prix doit être positif"),
  // Identifiant du contact si connu (optionnel, pour pré-remplir).
  contactId: z.string().uuid().nullable().optional(),
  // Source de la vente (ex. "vitrine", "billetterie").
  source: z.string().trim().max(200).nullable().optional(),
});

// Crée une session Stripe Checkout pour l'achat d'un billet (mode "payment",
// paiement unique). Accessible sans authentification depuis la vitrine publique.
// La confirmation réelle (création du billet + anti-surréservation) se fait
// exclusivement par le webhook signé /api/stripe/webhook (checkout.session.completed
// avec metadata.type === "billet"), jamais par cette route.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ evenementId: string }> },
) {
  const { evenementId } = await params;

  // Validation de l'UUID de l'événement.
  if (!z.string().uuid().safeParse(evenementId).success) {
    return NextResponse.json(
      { error: "Identifiant d'événement invalide" },
      { status: 400 },
    );
  }

  // Lecture et validation du corps.
  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const validation = validerCorps(billetterieCheckoutSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const { prix, contactId, source } = validation.donnees;

  // Vérification que l'événement existe, est public et non annulé/archivé.
  const [evenement] = await db
    .select({
      id: evenements.id,
      nom: evenements.nom,
      date: evenements.date,
      statut: evenements.statut,
      archive: evenements.archive,
      capacite: evenements.capacite,
    })
    .from(evenements)
    .where(
      and(
        eq(evenements.id, evenementId),
        eq(evenements.archive, false),
        eq(evenements.statut, "prevu"), // seuls les événements "prevu" sont vendus publiquement
      ),
    )
    .limit(1);

  if (!evenement) {
    return NextResponse.json(
      { error: "Événement introuvable ou non disponible à la vente" },
      { status: 404 },
    );
  }

  // Vérification anti-surréservation : s'il y a une jauge, on compte les billets
  // confirmés existants. Si complet, on refuse la création de session (le visiteur
  // sera mis en liste d'attente via le flux normal, pas via Stripe).
  if (evenement.capacite !== null && evenement.capacite > 0) {
    const [{ valeur: nombreConfirmes }] = await db
      .select({ valeur: sql<number>`count(*)::int` })
      .from(billets)
      .where(and(eq(billets.evenementId, evenementId), eq(billets.statut, "confirme")));

    if (nombreConfirmes >= evenement.capacite) {
      return NextResponse.json(
        { error: "Événement complet — liste d'attente uniquement" },
        { status: 409 },
      );
    }
  }

  // Dégradation propre si Stripe n'est pas configuré (règle projet D13).
  if (!stripeConfigure()) {
    return NextResponse.json(
      { error: "Paiement non configuré (STRIPE_SECRET_KEY absent)" },
      { status: 503 },
    );
  }

  const montantCentimes = Math.round(prix * 100);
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
              name: `Billet — ${evenement.nom}`,
              description: `Événement du ${evenement.date}`,
            },
            unit_amount: montantCentimes,
          },
          quantity: 1,
        },
      ],
      // Métadonnées critiques pour le webhook : type, evenementId, prix, contactId.
      metadata: {
        type: "billet",
        evenementId,
        prix: montantCentimes.toString(),
        contactId: contactId ?? "",
        source: source ?? "vitrine",
      },
      success_url: `${origine}/vitrine/evenements/${evenementId}?paiement=en_cours`,
      cancel_url: `${origine}/vitrine/evenements/${evenementId}?paiement=annule`,
    });

    return NextResponse.json({ url: session.url });
  } catch (erreur) {
    console.error("Erreur création session Stripe billetterie:", erreur);
    return NextResponse.json(
      { error: "Impossible de créer la session de paiement" },
      { status: 500 },
    );
  }
}