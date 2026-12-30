import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { abonnementsModules, commandesModules } from "@/db/schema";
import { consignerAudit } from "@/lib/audit";
import { verifierDroit } from "@/lib/autorisation";
import { obtenirStripe, stripeConfigure } from "@/lib/stripe";

// Remboursement d'une commande de modules (store.midaserp) — T-045.
//
// Modèle staff-only (arbitrage COORD1) : aucun contrôle d'appartenance
// ligne à ligne. L'ancien comparait `commandes.client_id` (identifiant de
// la table clients) à `session.userId` (identifiant de la table
// utilisateurs) : deux clés de nature différente, il rejetait donc
// systématiquement tout le monde en 403 (route morte). Le périmètre est
// porté par la MATRICE RBAC de src/lib/autorisation.ts :
// `commandes:ecriture` (administrateur / gestionnaire) est le seul
// garde-fou, via `verifierDroit` — aucune vérification de rôle ad hoc.
//
// Le remboursement est réel : refund Stripe avec clé d'idempotence par
// commande (un rejeu ne rembourse jamais deux fois), puis résiliation de
// l'abonnement récurrent s'il existe. La transition payee → remboursee est
// atomique (garde de statut dans le WHERE) et journalisée dans audit_log
// dans la même transaction que l'écriture : la ligne d'audit existe si et
// seulement si la transition a réellement eu lieu.
//
// La route ne lit AUCUN corps : elle n'a aucune entrée métier hormis
// l'id de l'URL, donc request.json()/request.text() n'est jamais appelé
// (un corps malformé est ignoré, il ne peut pas faillir le traitement).

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Note consignée — la route n'a aucun champ de note persistant dans
// commandes_modules et T-045 n'ajoute aucune migration — quand Stripe
// n'est pas configuré sur le conteneur pour un paiement unique : le
// statut bascule quand même mais le refund réel reste à émettre à la main
// dans le dashboard Stripe. La note part dans la réponse ET dans le
// champ `apres` du journal d'audit (JSONB) pour ne pas se perdre.
const NOTE_REMBOURSEMENT_MANUEL =
  "Remboursement manuel à faire : STRIPE_SECRET_KEY absent, aucun remboursement Stripe n'a été émis.";

type CommandeCible = {
  id: string;
  statut: string;
  montantTotalCentimes: number;
  stripeSessionId: string | null;
  stripeSubscriptionId: string | null;
};

// Ce que le remboursement a effectivement produit, consigné à la fois
// dans la réponse et dans le champ `apres` de l'audit (audit_log est en
// JSONB : le remboursement n'a pas de colonne dédiée dans
// commandes_modules, seule la transition de statut y figure).
type ContexteRemboursement = {
  remboursementId: string | null;
  abonnementResilie: boolean;
  note?: string;
};

type LigneRemboursee = {
  id: string;
  statut: string;
  montantTotalCentimes: number;
} & ContexteRemboursement;

function messageErreur(erreur: unknown): string {
  return erreur instanceof Error ? erreur.message : String(erreur);
}

// Transition payee → remboursee atomique + désactivation des abonnements
// locaux + journal d'audit, dans UNE transaction. `commandes_modules` n'a
// pas de colonne `version` (contrairement aux tables couvertes par
// `modifierAvecAudit`) : la garde de transition vit dans le WHERE —
// 0 ligne signifie qu'une requête concurrente a déjà remboursé la
// commande (course perdue → 409, aucune écriture fantôme).
//
// Désactiver les abonnements locaux ici est indispensable : sans cela,
// un client remboursé garderait son accès payant après la résiliation
// Stripe.
async function marquerRemboursee(
  request: NextRequest,
  commande: CommandeCible,
  contexte: ContexteRemboursement,
): Promise<LigneRemboursee | null> {
  return db.transaction(async (tx) => {
    const [apres] = await tx
      .update(commandesModules)
      .set({ statut: "remboursee" })
      .where(
        and(
          eq(commandesModules.id, commande.id),
          eq(commandesModules.statut, "payee"),
        ),
      )
      .returning({
        id: commandesModules.id,
        statut: commandesModules.statut,
        montantTotalCentimes: commandesModules.montantTotalCentimes,
      });
    if (!apres) return null;

    if (commande.stripeSubscriptionId) {
      await tx
        .update(abonnementsModules)
        .set({ actif: false, dateFin: new Date() })
        .where(
          eq(
            abonnementsModules.stripeSubscriptionId,
            commande.stripeSubscriptionId,
          ),
        );
    }

    await consignerAudit(tx, request, {
      action: "modification",
      table: "commandes_modules",
      entiteId: commande.id,
      avant: commande,
      apres: { ...apres, ...contexte },
    });

    return { ...apres, ...contexte };
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // MATRICE deny-by-default : arbitre avant toute lecture de la base ou
  // validation du paramètre d'URL.
  const refus = verifierDroit(request, "commandes", "ecriture");
  if (refus) return refus;

  const { id } = await params;

  // Un id non-UUID ferait planter le cast uuid de la clause WHERE côté
  // Postgres (500) : on répond 404, identique à "introuvable", pour ne
  // pas créer d'oracle sur le format des identifiants.
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });
  }

  const [commande] = await db
    .select({
      id: commandesModules.id,
      statut: commandesModules.statut,
      montantTotalCentimes: commandesModules.montantTotalCentimes,
      stripeSessionId: commandesModules.stripeSessionId,
      stripeSubscriptionId: commandesModules.stripeSubscriptionId,
    })
    .from(commandesModules)
    .where(eq(commandesModules.id, id))
    .limit(1);

  if (!commande) {
    return NextResponse.json(
      { error: "Commande introuvable" },
      { status: 404 },
    );
  }

  // Idempotence métier : aucune écriture, aucun appel Stripe sur une
  // commande déjà remboursée (le rejeu ne doit jamais rembourser 2×).
  if (commande.statut === "remboursee") {
    return NextResponse.json(
      { error: "Cette commande a déjà été remboursée" },
      { status: 409 },
    );
  }
  if (commande.statut !== "payee") {
    return NextResponse.json(
      { error: "La commande n'est pas payée, impossible de la rembourser" },
      { status: 409 },
    );
  }

  // Tout paiement du store passe par Stripe Checkout (D5) : une commande
  // "payee" sans la moindre trace Stripe est incohérente — on refuse et
  // on laisse un humain vérifier, jamais de remboursement « cosmétique ».
  if (!commande.stripeSessionId && !commande.stripeSubscriptionId) {
    return NextResponse.json(
      {
        error:
          "Aucun paiement Stripe associé à cette commande : remboursement impossible.",
      },
      { status: 409 },
    );
  }

  // Dégradation propre si Stripe n'est pas configuré (AGENTS.md) :
  if (!stripeConfigure()) {
    // Un abonnement récurrent lié exige une résiliation Stripe que ce
    // conteneur ne peut pas émettre : on refuse (503) plutôt que de
    // marquer « remboursée » un client qui resterait prélevé à la
    // prochaine échéance.
    if (commande.stripeSubscriptionId) {
      return NextResponse.json(
        {
          error:
            "Remboursement impossible : STRIPE_SECRET_KEY n'est pas configuré sur ce conteneur (abonnement Stripe lié, résiliation requise).",
        },
        { status: 503 },
      );
    }

    // Paiement unique : aucune récurrence à résilier → le statut bascule
    // quand même, avec la note de remboursement manuel (arbitrage T-045).
    const resultat = await marquerRemboursee(request, commande, {
      remboursementId: null,
      abonnementResilie: false,
      note: NOTE_REMBOURSEMENT_MANUEL,
    });
    if (!resultat) {
      return NextResponse.json(
        { error: "Cette commande a déjà été remboursée" },
        { status: 409 },
      );
    }
    return NextResponse.json(resultat);
  }

  const stripe = obtenirStripe();

  // Résolution du PaymentIntent à rembourser : via la facture la plus
  // récente de l'abonnement récurrent (D5) s'il existe, sinon via la
  // session Checkout d'origine. `abonnementAnnulable` mémorise si
  // l'abonnement est encore résiliable — un abonnement déjà résilié ne
  // l'est plus (le rejeu ne doit pas échouer dessus).
  let paymentIntentId: string | null = null;
  let abonnementAnnulable = false;
  try {
    if (commande.stripeSubscriptionId) {
      const abonnement = await stripe.subscriptions.retrieve(
        commande.stripeSubscriptionId,
      );
      abonnementAnnulable =
        abonnement.status === "active" || abonnement.status === "trialing";
      if (typeof abonnement.latest_invoice === "string") {
        const paiements = await stripe.invoicePayments.list({
          invoice: abonnement.latest_invoice,
          limit: 1,
        });
        const paiement = paiements.data[0]?.payment;
        if (paiement?.type === "payment_intent" && paiement.payment_intent) {
          paymentIntentId =
            typeof paiement.payment_intent === "string"
              ? paiement.payment_intent
              : paiement.payment_intent.id;
        }
      }
    }
    if (!paymentIntentId && commande.stripeSessionId) {
      const session = await stripe.checkout.sessions.retrieve(
        commande.stripeSessionId,
      );
      const brut = session.payment_intent;
      paymentIntentId = typeof brut === "string" ? brut : (brut?.id ?? null);
    }
  } catch (erreur) {
    return NextResponse.json(
      {
        error: `Échec de la lecture du paiement Stripe : ${messageErreur(erreur)}`,
      },
      { status: 502 },
    );
  }

  if (!paymentIntentId) {
    return NextResponse.json(
      { error: "Aucun paiement Stripe récupérable pour cette commande." },
      { status: 409 },
    );
  }

  // Refund réel AVANT toute écriture en base : si le refund échoue, la
  // commande reste "payee" et le rejeu est sûr (clé d'idempotence par
  // commande → jamais de double remboursement).
  let remboursementId: string;
  try {
    const remboursement = await stripe.refunds.create(
      { payment_intent: paymentIntentId },
      { idempotencyKey: `remboursement-commande-${commande.id}` },
    );
    remboursementId = remboursement.id;
  } catch (erreur) {
    return NextResponse.json(
      { error: `Échec du remboursement Stripe : ${messageErreur(erreur)}` },
      { status: 502 },
    );
  }

  // Résiliation de l'abonnement récurrent, toujours avant l'écriture en
  // base : un échec laisse la commande "payee" (le rejeu, sûr, refera la
  // résiliation sans rembourser deux fois).
  let abonnementResilie = false;
  if (commande.stripeSubscriptionId && abonnementAnnulable) {
    try {
      await stripe.subscriptions.cancel(commande.stripeSubscriptionId);
      abonnementResilie = true;
    } catch (erreur) {
      return NextResponse.json(
        {
          error: `Échec : la résiliation de l'abonnement Stripe échouée (${messageErreur(erreur)})`,
          remboursementId,
        },
        { status: 502 },
      );
    }
  }

  const resultat = await marquerRemboursee(request, commande, {
    remboursementId,
    abonnementResilie,
  });
  if (!resultat) {
    // Course concurrente : un autre appel a déjà gagné la transition.
    // Le refund émis reste idempotent, le rejeu ne rembourse jamais 2×.
    return NextResponse.json(
      { error: "Cette commande a déjà été remboursée" },
      { status: 409 },
    );
  }

  return NextResponse.json(resultat);
}
