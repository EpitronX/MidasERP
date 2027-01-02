import { eq, inArray } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  commandesModules,
  deploiements,
  lignesCommandeModules,
  modules,
} from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { obtenirStripe, stripeConfigure } from "@/lib/stripe";
import { commandeModuleSchema, validerCorps } from "@/lib/validation";

// Paiement du panier (store.midaserp) : Stripe Checkout en mode
// "subscription" (D5 : abonnement récurrent, pas un paiement unique
// renouvelé manuellement comme pour les pages publiques). Confirmé par
// /api/stripe/webhook (checkout.session.completed, puis invoice.paid à
// chaque échéance). Le client est résolu par son sous-domaine ; la route
// exige une session authentifiée : l'écriture est soumise à la MATRICE
// RBAC (src/lib/autorisation.ts), aucun accès anonyme.
export async function POST(request: NextRequest) {
  // Écriture sur commandes_modules / lignes_commande_modules : la MATRICE
  // RBAC (src/lib/autorisation.ts) ouvre ces droits aux rôles de la console
  // store, comme la route jumelle store/modules/[slug]/commandes.
  const refusCommande = verifierDroit(request, "commandes", "ecriture");
  if (refusCommande) return refusCommande;
  const refusLignes = verifierDroit(
    request,
    "lignesCommandeModules",
    "ecriture",
  );
  if (refusLignes) return refusLignes;

  if (!stripeConfigure()) {
    return NextResponse.json(
      { error: "Paiement non configuré" },
      { status: 503 },
    );
  }

  const validation = validerCorps(commandeModuleSchema, await request.json());
  if (!validation.succes) {
    return NextResponse.json({ error: validation.erreur }, { status: 400 });
  }
  const donnees = validation.donnees;

  const [deploiement] = await db
    .select({ clientId: deploiements.clientId })
    .from(deploiements)
    .where(eq(deploiements.sousDomaine, donnees.sousDomaine))
    .limit(1);
  if (!deploiement) {
    return NextResponse.json(
      { error: "Sous-domaine inconnu" },
      { status: 404 },
    );
  }

  const lignes = await db
    .select({
      id: modules.id,
      nom: modules.nom,
      statut: modules.statut,
      prixMensuelCentimes: modules.prixMensuelCentimes,
    })
    .from(modules)
    .where(inArray(modules.id, donnees.moduleIds));

  // Seul un module approuvé et tarifé peut être vendu : un module suspendu
  // ou rejeté n'a pas été revu, un module gratuit n'a rien à facturer
  // (logique identique à store/modules/[slug]/commandes, 409).
  const modulesVendables = lignes.filter(
    (ligne) =>
      ligne.statut === "approuve" && ligne.prixMensuelCentimes !== null,
  );
  if (modulesVendables.length !== donnees.moduleIds.length) {
    return NextResponse.json(
      { error: "Un ou plusieurs modules du panier ne sont plus disponibles." },
      { status: 409 },
    );
  }

  const montantTotalCentimes = modulesVendables.reduce(
    (total, ligne) => total + (ligne.prixMensuelCentimes ?? 0),
    0,
  );

  // La commande et ses lignes doivent apparaître ensemble ou pas du tout :
  // une commande sans ligne serait incohérente (montant facturé sans
  // contenu identifiable).
  const commande = await db.transaction(async (tx) => {
    const [commande] = await tx
      .insert(commandesModules)
      .values({
        clientId: deploiement.clientId,
        montantTotalCentimes,
      })
      .returning();

    await tx.insert(lignesCommandeModules).values(
      modulesVendables.map((ligne) => ({
        commandeId: commande.id,
        moduleId: ligne.id,
        prixUnitaireCentimes: ligne.prixMensuelCentimes ?? 0,
      })),
    );

    return commande;
  });

  const origine = `https://${request.headers.get("host")}`;
  // Type de la session Checkout Stripe, déduit de la signature de
  // obtenirStripe() (aucun type exporté par src/lib/stripe.ts).
  type SessionStripe = Awaited<
    ReturnType<
      ReturnType<typeof obtenirStripe>["checkout"]["sessions"]["create"]
    >
  >;
  let session: SessionStripe;
  try {
    session = await obtenirStripe().checkout.sessions.create({
      mode: "subscription",
      line_items: modulesVendables.map((ligne) => ({
        price_data: {
          currency: "eur",
          product_data: { name: ligne.nom },
          unit_amount: ligne.prixMensuelCentimes ?? 0,
          recurring: { interval: "month" },
        },
        quantity: 1,
      })),
      subscription_data: { metadata: { commandeModuleId: commande.id } },
      metadata: { commandeModuleId: commande.id },
      success_url: `${origine}/store/panier?commande=en_cours`,
      cancel_url: `${origine}/store/panier?commande=annulee`,
    });
  } catch (erreur) {
    // La commande et ses lignes restent en base (traçabilité), mais ne
    // doivent pas rester indéfiniment "en_attente" sans session Stripe
    // associée.
    await db
      .update(commandesModules)
      .set({ statut: "echouee" })
      .where(eq(commandesModules.id, commande.id));
    throw erreur;
  }

  await db
    .update(commandesModules)
    .set({ stripeSessionId: session.id })
    .where(eq(commandesModules.id, commande.id));

  return NextResponse.json({ url: session.url });
}
