import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { commandesModules, lignesCommandeModules } from "@/db/schema";
import { supprimerParId } from "@/lib/api";
import { verifierDroit } from "@/lib/autorisation";
import { obtenirStripe } from "@/lib/stripe";
import { validerCorps } from "@/lib/validation";

// Commandes de modules (store.midaserp) : détail par ID (GET/PATCH/DELETE).
//
// La table "commandes" doit être ajoutée à la MATRICE RBAC dans
// src/lib/autorisation.ts pour que verifierDroit ouvre l'accès aux rôles
// (matrice deny-by-default : une table absente = 403 pour tous les rôles).
//
// Le PATCH ne marque jamais une commande "payee" sur simple affirmation :
// toute transition vers "payee" exige une preuve de paiement Stripe
// vérifiée côté serveur (voir PATCH ci-dessous).

const commandeStatutMajSchema = z.object({
  statut: z.enum(["en_attente", "payee", "echouee", "remboursee"]),
  // Preuve de paiement exigée UNIQUEMENT pour la transition vers "payee" :
  // identifiant de session Checkout Stripe (ou payment intent) vérifié
  // côté serveur auprès de Stripe. Les autres transitions (en_attente,
  // echouee, remboursee) n'en ont pas besoin et restent inchangées.
  stripeSessionId: z.string().min(1).max(255).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "commandes", "lecture");
  if (refus) {
    return refus;
  }

  const { id } = await params;

  const clientId = request.nextUrl.searchParams.get("clientId");
  if (!clientId) {
    return NextResponse.json({ error: "clientId manquant" }, { status: 400 });
  }

  const [commande] = await db
    .select({
      id: commandesModules.id,
      clientId: commandesModules.clientId,
      statut: commandesModules.statut,
      montantTotalCentimes: commandesModules.montantTotalCentimes,
      devise: commandesModules.devise,
      createdAt: commandesModules.createdAt,
      payeeLe: commandesModules.payeeLe,
    })
    .from(commandesModules)
    .where(
      and(eq(commandesModules.id, id), eq(commandesModules.clientId, clientId)),
    )
    .limit(1);

  if (!commande) {
    return NextResponse.json(
      { error: "Commande introuvable" },
      { status: 404 },
    );
  }

  const lignes = await db
    .select({
      id: lignesCommandeModules.id,
      moduleId: lignesCommandeModules.moduleId,
      prixUnitaireCentimes: lignesCommandeModules.prixUnitaireCentimes,
    })
    .from(lignesCommandeModules)
    .where(eq(lignesCommandeModules.commandeId, id));

  return NextResponse.json({ ...commande, lignes });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const refus = verifierDroit(request, "commandes", "ecriture");
  if (refus) {
    return refus;
  }

  const { id } = await params;

  const validation = validerCorps(
    commandeStatutMajSchema,
    await request.json(),
  );
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const { statut, stripeSessionId } = validation.donnees;

  const [existante] = await db
    .select({
      id: commandesModules.id,
      statut: commandesModules.statut,
      stripeSessionId: commandesModules.stripeSessionId,
    })
    .from(commandesModules)
    .where(eq(commandesModules.id, id))
    .limit(1);
  if (!existante) {
    return NextResponse.json(
      { error: "Commande introuvable" },
      { status: 404 },
    );
  }

  // Un passage à "payee" n'est jamais automatique : la seule preuve
  // acceptée est un paiement Stripe réel, vérifié côté serveur — soit par
  // le webhook signé (/api/stripe/webhook), soit par la session Checkout
  // indiquée dans `stripeSessionId` et interrogée chez Stripe ci-dessous.
  // Les autres transitions (en_attente, echouee, remboursee) ne sont pas
  // concernées et restent libres comme avant. Cas limite : la commande est
  // déjà "payee", la demande est un no-op et ne demande pas de nouvelle
  // preuve.
  if (statut === "payee" && existante.statut !== "payee") {
    if (!stripeSessionId) {
      // Refus explicite (P1-D01, docs/synthese-p1-2026-12-30.md) : sans
      // identifiant de session, aucune vérification n'est possible — ce
      // PATCH ne doit plus basculer une commande en "payee" sur simple
      // affirmation du client.
      return NextResponse.json(
        {
          error:
            "Passage à « payee » refusé : preuve de paiement Stripe requise (stripeSessionId), sinon utiliser le webhook signé /api/stripe/webhook",
        },
        { status: 400 },
      );
    }

    // Vérification réelle chez Stripe via la lib existante
    // (src/lib/stripe.ts, importée par panier/commander et stripe/webhook) :
    // la session est récupérée côté serveur, jamais crus au corps de
    // requête. Fail-closed : Stripe non configuré, session inconnue,
    // non payée ou erreur réseau = refus (409), jamais de bascule en
    // "payee" sans preuve.
    let preuveValide = false;
    try {
      const sessionStripe = await obtenirStripe().checkout.sessions.retrieve(
        stripeSessionId,
      );
      // Session réellement payée ET rattachée à CETTE commande : soit son
      // metadata posée par POST /api/store/panier/commander
      // (commandeModuleId), soit l'identifiant déjà stocké en base.
      const lieeALaCommande =
        sessionStripe.metadata?.commandeModuleId === id ||
        existante.stripeSessionId === stripeSessionId;
      preuveValide =
        lieeALaCommande && sessionStripe.payment_status === "paid";
    } catch {
      preuveValide = false;
    }
    if (!preuveValide) {
      return NextResponse.json(
        {
          error:
            "Passage à « payee » refusé : session Stripe introuvable, non payée ou non associée à cette commande",
        },
        { status: 409 },
      );
    }
  }

  // commandesModules n'a pas de colonne "version" : pas de verrouillage
  // optimiste via modifierAvecAudit, mise à jour directe du statut.
  // payeeLe n'est horodaté que lors d'un passage réel à "payee" déjà prouvé
  // ci-dessus (le webhook signé fait de même), jamais sur un no-op.
  const champsMaj: { statut: typeof statut; payeeLe?: Date } = { statut };
  if (statut === "payee" && existante.statut !== "payee") {
    champsMaj.payeeLe = new Date();
  }

  const [miseAJour] = await db
    .update(commandesModules)
    .set(champsMaj)
    .where(eq(commandesModules.id, id))
    .returning();

  return NextResponse.json(miseAJour);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  // supprimerParId verifie le droit "suppression", renvoie 404 / 409 / 204.
  return supprimerParId(request, "commandes", commandesModules, id);
}
