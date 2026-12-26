import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { db } from "@/db";
import { pagesPubliques } from "@/db/schema-metier";
import {
  abonnementsModules,
  commandesModules,
  lignesCommandeModules,
  modules,
  revenusAuteursModules,
} from "@/db/schema";
import { calculerExpiration } from "@/lib/expiration-pages";
import { obtenirStripe } from "@/lib/stripe";

// Part reversée par défaut à l'auteur d'un module communautaire payant,
// à confirmer côté mécanique commerciale (cadrage store.midaserp) avant
// tout vrai versement.
const PART_AUTEUR_POURCENT_DEFAUT = 70;

// Confirme une commande du store de modules : active (ou prolonge) les
// abonnements correspondants et constate la part revenant à chaque
// auteur communautaire. Idempotent par construction : repose sur le
// statut de la commande, que Stripe peut notifier plusieurs fois pour le
// même événement.
async function confirmerCommandeModule(commandeId: string) {
  const [commande] = await db
    .select()
    .from(commandesModules)
    .where(eq(commandesModules.id, commandeId))
    .limit(1);
  if (!commande || commande.statut === "payee") return;

  const lignes = await db
    .select({
      moduleId: lignesCommandeModules.moduleId,
      prixUnitaireCentimes: lignesCommandeModules.prixUnitaireCentimes,
      auteurId: modules.auteurId,
    })
    .from(lignesCommandeModules)
    .innerJoin(modules, eq(modules.id, lignesCommandeModules.moduleId))
    .where(eq(lignesCommandeModules.commandeId, commandeId));

  for (const ligne of lignes) {
    await db
      .insert(abonnementsModules)
      .values({
        clientId: commande.clientId,
        moduleId: ligne.moduleId,
        prixMensuelCentimes: ligne.prixUnitaireCentimes,
      })
      .onConflictDoUpdate({
        target: [abonnementsModules.clientId, abonnementsModules.moduleId],
        set: { actif: true, dateFin: null, prixMensuelCentimes: ligne.prixUnitaireCentimes },
      });

    if (ligne.auteurId) {
      const montantAuteur = Math.round(
        (ligne.prixUnitaireCentimes * PART_AUTEUR_POURCENT_DEFAUT) / 100,
      );
      await db.insert(revenusAuteursModules).values({
        moduleId: ligne.moduleId,
        commandeId: commande.id,
        montantBrutCentimes: ligne.prixUnitaireCentimes,
        partAuteurPourcent: PART_AUTEUR_POURCENT_DEFAUT,
        montantAuteurCentimes: montantAuteur,
      });
    }
  }

  await db
    .update(commandesModules)
    .set({ statut: "payee", payeeLe: new Date() })
    .where(eq(commandesModules.id, commandeId));
}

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

    const commandeModuleId = session.metadata?.commandeModuleId;
    if (commandeModuleId) {
      await confirmerCommandeModule(commandeModuleId);
    }
  }

  return NextResponse.json({ received: true });
}
