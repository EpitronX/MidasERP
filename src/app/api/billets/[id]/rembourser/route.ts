import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { billets, remboursementsBillets } from "@/db/schema-metier";
import { consignerAudit } from "@/lib/audit";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { montantBilletEnCentimes, peutRembourserBillet } from "@/lib/remboursement-billets";
import { obtenirStripe, stripeConfigure } from "@/lib/stripe";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type BilletCible = {
  id: string;
  statut: string;
  prix: string;
  stripeSessionId: string | null;
  stripePaymentIntentId: string | null;
};

function messageErreur(erreur: unknown): string {
  return erreur instanceof Error ? erreur.message : String(erreur);
}

async function marquerBilletRembourse(
  request: NextRequest,
  billet: BilletCible,
  contexte: {
    stripeRefundId: string;
    montantCentimes: number;
    motif: string | null;
  },
  parUtilisateurId: string | null,
) {
  return db.transaction(async (tx) => {
    const [apres] = await tx
      .update(billets)
      .set({ statut: "rembourse" })
      .where(and(eq(billets.id, billet.id), eq(billets.statut, "confirme")))
      .returning({
        id: billets.id,
        statut: billets.statut,
        prix: billets.prix,
      });

    if (!apres) return null;

    const [remboursement] = await tx
      .insert(remboursementsBillets)
      .values({
        billetId: billet.id,
        stripeRefundId: contexte.stripeRefundId,
        montantCentimes: contexte.montantCentimes,
        motif: contexte.motif,
        parUtilisateurId,
      })
      .returning({
        id: remboursementsBillets.id,
        stripeRefundId: remboursementsBillets.stripeRefundId,
        montantCentimes: remboursementsBillets.montantCentimes,
        remburseLe: remboursementsBillets.remburseLe,
      });

    await consignerAudit(tx, request, {
      action: "modification",
      table: "billets",
      entiteId: billet.id,
      avant: {
        id: billet.id,
        statut: billet.statut,
        prix: billet.prix,
        stripeSessionId: billet.stripeSessionId,
        stripePaymentIntentId: billet.stripePaymentIntentId,
      },
      apres: {
        ...apres,
        remboursementId: remboursement?.id ?? null,
        stripeRefundId: contexte.stripeRefundId,
        montantCentimes: contexte.montantCentimes,
      },
    });

    return { ...apres, remboursement };
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // RBAC deny-by-default : droit d'ecriture sur les billets.
  const refus = verifierDroit(request, "billets", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Billet introuvable" }, { status: 404 });
  }

  const [billet] = await db
    .select({
      id: billets.id,
      statut: billets.statut,
      prix: billets.prix,
      stripeSessionId: billets.stripeSessionId,
      stripePaymentIntentId: billets.stripePaymentIntentId,
    })
    .from(billets)
    .where(eq(billets.id, id))
    .limit(1);

  if (!billet) {
    return NextResponse.json({ error: "Billet introuvable" }, { status: 404 });
  }

  // Idempotence metier : ne jamais rembourser deux fois.
  const [remboursementExistant] = await db
    .select({ id: remboursementsBillets.id })
    .from(remboursementsBillets)
    .where(eq(remboursementsBillets.billetId, id))
    .limit(1);

  const decision = peutRembourserBillet({
    statutBillet: billet.statut,
    dejaRembourse: Boolean(remboursementExistant),
    stripeSessionIdPresent: Boolean(billet.stripeSessionId),
    stripePaymentIntentIdPresent: Boolean(billet.stripePaymentIntentId),
  });
  if (!decision.ok) {
    return NextResponse.json({ error: decision.erreur }, { status: decision.statut });
  }

  const montantCentimes = montantBilletEnCentimes(billet.prix);
  if (montantCentimes === null) {
    return NextResponse.json(
      { error: "Montant du billet invalide, remboursement impossible." },
      { status: 409 },
    );
  }

  if (!stripeConfigure()) {
    return NextResponse.json(
      {
        error:
          "Remboursement impossible : STRIPE_SECRET_KEY n'est pas configur\u00e9 sur ce conteneur.",
      },
      { status: 503 },
    );
  }

  const stripe = obtenirStripe();

  // Resolution du PaymentIntent : colonne directe si presente, sinon via la session Checkout.
  let paymentIntentId: string | null = billet.stripePaymentIntentId ?? null;
  if (!paymentIntentId && billet.stripeSessionId) {
    try {
      const session = await stripe.checkout.sessions.retrieve(billet.stripeSessionId);
      const brut = session.payment_intent;
      paymentIntentId = typeof brut === "string" ? brut : (brut?.id ?? null);
    } catch (erreur) {
      return NextResponse.json(
        { error: `\u00c9chec de la lecture du paiement Stripe : ${messageErreur(erreur)}` },
        { status: 502 },
      );
    }
  }

  if (!paymentIntentId) {
    return NextResponse.json(
      { error: "Aucun paiement Stripe récupérable pour ce billet." },
      { status: 409 },
    );
  }

  // Refund réel AVANT toute écriture en base (pattern store) :
  // clé d'idempotence dérivée du billet => rejeu = même refund Stripe.
  let stripeRefundId: string;
  try {
    const remboursement = await stripe.refunds.create(
      { payment_intent: paymentIntentId },
      { idempotencyKey: `remboursement-billet-${billet.id}` },
    );
    stripeRefundId = remboursement.id;
  } catch (erreur) {
    return NextResponse.json(
      { error: `\u00c9chec du remboursement Stripe : ${messageErreur(erreur)}` },
      { status: 502 },
    );
  }

  const session = obtenirSession(request);
  const parUtilisateurId = session?.userId ?? null;

  const resultat = await marquerBilletRembourse(
    request,
    billet,
    { stripeRefundId, montantCentimes, motif: null },
    parUtilisateurId,
  );

  if (!resultat) {
    // Course concurrente : la garde de statut (confirme) a échoué.
    // Le refund Stripe est idempotent (même clé) donc pas de double remboursement.
    return NextResponse.json(
      { error: "Ce billet a déjà été remboursé" },
      { status: 409 },
    );
  }

  return NextResponse.json({
    ...resultat,
    stripeRefundId,
    montantCentimes,
  });
}
