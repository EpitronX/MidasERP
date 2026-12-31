import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { commandesModules } from "@/db/schema";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { obtenirStripe, stripeConfigure } from "@/lib/stripe";
import { commandeModuleSchema, validerCorps } from "@/lib/validation";

// Confirmation de paiement d'une commande de modules (store.midaserp).
// POST passe le statut de "en_attente" à "payee" et horodate payeeLe —
// mais JAMAIS sur simple affirmation (P1-D01) : la transition exige une
// preuve Stripe réelle vérifiée côté serveur. La seule autre voie
// légitime reste le webhook signé /api/stripe/webhook (pattern
// src/app/api/stripe/webhook/route.ts), qui crée aussi les abonnements.
//
// Corrections du lot T-048d (docs/coord-t048d-audit-report.md) :
// - P1-1 : preuve stricte (stripeSessionId en base + session Checkout
//   interrogée chez Stripe), sinon aucune transition (409).
// - P1-2 : périmètre appliqué dans la clause WHERE (anti-oracle 404,
//   cohérent avec GET /api/store/commandes/[id] et la clause
//   commandes/[id]/lignes/route.ts) + garde d'appartenance en second
//   recours si la clause WHERE venait à être retirée (403).
// - P2-1 : transition atomique (UPDATE borné à statut "en_attente") :
//   ni double confirmation, ni retour "remboursee"/"echouee" → "payee".
// - P2-4 : stripeConfigure() → 503 propre si STRIPE_SECRET_KEY absent
//   (dégradation propre, règle projet).
// - P2-3 : request.json() gardé → 400 sur JSON malformé (y9ra Info-3).
//
// Arbitrage ouvert #332 (docs/conflits.md) : la route n'a aucun appelant
// UI ; elle n'est pas supprimée ici, seulement sécurisée (consigne de la
// tâche).

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "commandes", "ecriture");
  if (refus) {
    return refus;
  }

  const { id } = await params;

  const session = obtenirSession(request);
  if (!session) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  // Corps gardé : un JSON malformé doit produire un 400 JSON, jamais une
  // exception non interceptée (500) — y9ra Info-3 / audit P2-3.
  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const validation = validerCorps(commandeModuleSchema, corps);
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }

  // Périmètre dans le WHERE (P1-2) : une commande hors de l'espace de
  // l'utilisateur de session est invisible — même réponse 404 que pour une
  // commande inexistante (anti-oracle), sur le modèle de GET
  // /api/store/commandes/[id] (WHERE id + clientId → 404) et de
  // commandes/[id]/lignes/route.ts. Nota : clients.id et utilisateurs.id
  // sont deux espaces d'UUID disjoints (audit P1-2) — tant que
  // l'arbitrage #332 (corriger vs désactiver) n'est pas tranché, la route
  // reste fail-closed en production plutôt que de laisser passer une
  // commande d'un autre client.
  const [commande] = await db
    .select({
      id: commandesModules.id,
      clientId: commandesModules.clientId,
      statut: commandesModules.statut,
      montantTotalCentimes: commandesModules.montantTotalCentimes,
      stripeSessionId: commandesModules.stripeSessionId,
      payeeLe: commandesModules.payeeLe,
    })
    .from(commandesModules)
    .where(
      and(
        eq(commandesModules.id, id),
        eq(commandesModules.clientId, session.userId),
      ),
    )
    .limit(1);

  if (!commande) {
    return NextResponse.json(
      { error: "Commande introuvable" },
      { status: 404 },
    );
  }

  // Second recours (défense en profondeur) : si la clause WHERE ci-dessus
  // est un jour retirée ou contournée, la commande d'un autre client
  // reste refusée ici, jamais mise à jour (spécification route.test.ts).
  if (commande.clientId !== session.userId) {
    return NextResponse.json(
      { error: "Cette commande n'appartient pas à votre compte" },
      { status: 403 },
    );
  }

  if (commande.statut === "payee") {
    return NextResponse.json({ error: "Commande déjà payée" }, { status: 409 });
  }

  // P2-4 : repli propre si Stripe n'est pas configuré. Placé après les
  // gardes d'existence/appartenance/statut (404/403/409 indépendants de
  // la config) mais avant toute lecture de preuve : sans clé, aucune
  // vérification n'est possible et la route ne doit jamais deviner.
  if (!stripeConfigure()) {
    return NextResponse.json(
      { error: "Paiement non configuré (STRIPE_SECRET_KEY absent)" },
      { status: 503 },
    );
  }

  // P1-1 : sans identifiant de session Checkout stocké par
  // POST /api/store/panier/commander, aucune vérification n'est
  // possible — aucune transition (fail-closed). La voie alternative est
  // le webhook signé /api/stripe/webhook, jamais ce POST.
  if (!commande.stripeSessionId) {
    return NextResponse.json(
      {
        error:
          "Passage à « payee » refusé : aucune session Stripe associée à cette commande (stripeSessionId absent) — utiliser le webhook signé /api/stripe/webhook",
      },
      { status: 409 },
    );
  }

  // Vérification réelle chez Stripe (jamais crus au corps de requête) :
  // la session est récupérée côté serveur et doit être payée, rattachée à
  // CETTE commande (metadata.commandeModuleId posée par panier/commander,
  // anti-substitution) et cohérente en montant. Fail-closed : toute
  // erreur réseau, session inconnue ou montant divergent = refus, jamais
  // de bascule en "payee" sans preuve.
  let preuveValide = false;
  try {
    const sessionStripe = await obtenirStripe().checkout.sessions.retrieve(
      commande.stripeSessionId,
    );
    const lieeALaCommande =
      sessionStripe.metadata?.commandeModuleId === commande.id;
    const payee =
      sessionStripe.payment_status === "paid" ||
      sessionStripe.status === "complete";
    const montantCoherent =
      sessionStripe.amount_total === commande.montantTotalCentimes;
    preuveValide = lieeALaCommande && payee && montantCoherent;
  } catch {
    preuveValide = false;
  }
  if (!preuveValide) {
    return NextResponse.json(
      {
        error:
          "Passage à « payee » refusé : session Stripe introuvable, non payée, montant incohérent ou non associée à cette commande",
      },
      { status: 409 },
    );
  }

  // P2-1 + P3-2 : transition atomique. Le WHERE n'autorise que le
  // passage "en_attente" → "payee" : deux requêtes concurrentes ne
  // confirment qu'une fois, et une commande "remboursee"/"echouee" ne
  // repasse jamais à "payee" (pattern du webhook
  // src/app/api/stripe/webhook/route.ts:38-48, étendu aux statuts
  // bloqués). .returning() vide = ligne modifiée entre la lecture et
  // l'écriture → 409 (jamais de 200 sans corps).
  const [miseAJour] = await db
    .update(commandesModules)
    .set({ statut: "payee", payeeLe: new Date() })
    .where(
      and(
        eq(commandesModules.id, id),
        eq(commandesModules.statut, "en_attente"),
      ),
    )
    .returning({
      id: commandesModules.id,
      statut: commandesModules.statut,
      payeeLe: commandesModules.payeeLe,
      montantTotalCentimes: commandesModules.montantTotalCentimes,
    });

  if (!miseAJour) {
    return NextResponse.json(
      { error: "Commande déjà traitée (statut modifié entre-temps)" },
      { status: 409 },
    );
  }

  return NextResponse.json(miseAJour);
}
