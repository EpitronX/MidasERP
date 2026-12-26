import { NextRequest, NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { commandesModules, deploiements, lignesCommandeModules, modules } from "@/db/schema";
import { commandeModuleSchema, validerCorps } from "@/lib/validation";
import { obtenirStripe, stripeConfigure } from "@/lib/stripe";

// Paiement du panier (store.midaserp) : identique au principe déjà en
// place pour le renouvellement d'une page publique (Stripe Checkout,
// confirmé par /api/stripe/webhook). Le client est résolu par son
// sous-domaine, public et déjà connu de lui — pas de session requise ici,
// la confirmation du paiement est ce qui fait foi.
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

  const [commande] = await db
    .insert(commandesModules)
    .values({
      clientId: deploiement.clientId,
      montantTotalCentimes,
    })
    .returning();

  await db.insert(lignesCommandeModules).values(
    modulesApprouves.map((ligne) => ({
      commandeId: commande.id,
      moduleId: ligne.id,
      prixUnitaireCentimes: ligne.prixMensuelCentimes ?? 0,
    })),
  );

  const origine = `https://${request.headers.get("host")}`;
  const session = await obtenirStripe().checkout.sessions.create({
    mode: "payment",
    line_items: modulesApprouves.map((ligne) => ({
      price_data: {
        currency: "eur",
        product_data: { name: ligne.nom },
        unit_amount: ligne.prixMensuelCentimes ?? 0,
      },
      quantity: 1,
    })),
    metadata: { commandeModuleId: commande.id },
    success_url: `${origine}/store/panier?commande=en_cours`,
    cancel_url: `${origine}/store/panier?commande=annulee`,
  });

  await db
    .update(commandesModules)
    .set({ stripeSessionId: session.id })
    .where(eq(commandesModules.id, commande.id));

  return NextResponse.json({ url: session.url });
}
