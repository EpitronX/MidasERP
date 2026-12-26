import { NextRequest, NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { commandesModules, deploiements, lignesCommandeModules, modules } from "@/db/schema";
import { commandeModuleSchema, validerCorps } from "@/lib/validation";
import { obtenirStripe, stripeConfigure } from "@/lib/stripe";

// Paiement du panier (store.midaserp) : Stripe Checkout en mode
// "subscription" (D5 : abonnement récurrent, pas un paiement unique
// renouvelé manuellement comme pour les pages publiques). Confirmé par
// /api/stripe/webhook (checkout.session.completed, puis invoice.paid à
// chaque échéance). Le client est résolu par son sous-domaine, public et
// déjà connu de lui — pas de session requise ici, la confirmation du
// paiement est ce qui fait foi.
export async function POST(request: NextRequest) {
  if (!stripeConfigure()) {
    return NextResponse.json({ error: "Paiement non configuré" }, { status: 503 });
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
    return NextResponse.json({ error: "Sous-domaine inconnu" }, { status: 404 });
  }

  const lignes = await db
    .select({
      id: modules.id,
      nom: modules.nom,
      prixMensuelCentimes: modules.prixMensuelCentimes,
    })
    .from(modules)
    .where(inArray(modules.id, donnees.moduleIds));

  const modulesApprouves = lignes.filter((ligne) => ligne.prixMensuelCentimes !== null);
  if (modulesApprouves.length !== donnees.moduleIds.length) {
    return NextResponse.json(
      { error: "Un ou plusieurs modules du panier ne sont plus disponibles." },
      { status: 409 },
    );
  }

  const montantTotalCentimes = modulesApprouves.reduce(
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
      modulesApprouves.map((ligne) => ({
        commandeId: commande.id,
        moduleId: ligne.id,
        prixUnitaireCentimes: ligne.prixMensuelCentimes ?? 0,
      })),
    );

    return commande;
  });

  const origine = `https://${request.headers.get("host")}`;
  let session;
  try {
    session = await obtenirStripe().checkout.sessions.create({
      mode: "subscription",
      line_items: modulesApprouves.map((ligne) => ({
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
