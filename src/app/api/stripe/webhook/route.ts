import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/db";
import {
  abonnementsModules,
  commandesModules,
  lignesCommandeModules,
  modules,
  revenusAuteursModules,
} from "@/db/schema";
import {
  codesPromo,
  contacts,
  cotisations,
  dons,
  evenements,
  lieux,
  pagesPubliques,
  tarifsBillets,
  webhooksStripeTraites,
} from "@/db/schema-metier";
import { calculerExpiration } from "@/lib/expiration-pages";
import { obtenirStripe } from "@/lib/stripe";
import { reserverBilletAvecGestionCapacite } from "@/lib/billetterie-anti-surreservation";
import { envoyerEmailBrevo } from "@/lib/notifications/brevo";
import { notifier } from "@/lib/push";
import { construireMessageConfirmationBillet } from "@/lib/rappels";

// Part reversée par défaut à l'auteur d'un module communautaire payant
// (D4, confirmée à 70 %).
const PART_AUTEUR_POURCENT_DEFAUT = 70;

// Démarre l'abonnement Stripe récurrent (D5) correspondant à une commande
// du store de modules : active les abonnements_modules, sans constater de
// revenu ici (voir enregistrerRevenuFacture, appelé séparément pour
// chaque facture payée, y compris la toute première — évite de compter
// deux fois le premier mois).
async function demarrerAbonnementsModule(
  commandeId: string,
  stripeSubscriptionId: string,
) {
  const [commande] = await db
    .select()
    .from(commandesModules)
    .where(eq(commandesModules.id, commandeId))
    .limit(1);
  if (!commande) return;

  // Transition atomique : on ne démarre les abonnements que si la commande
  // passe effectivement à "payee" (idempotence webhook / anti double-traitement).
  const [commandePayee] = await db
    .update(commandesModules)
    .set({ statut: "payee", payeeLe: new Date(), stripeSubscriptionId })
    .where(
      and(
        eq(commandesModules.id, commandeId),
        ne(commandesModules.statut, "payee"),
      ),
    )
    .returning({ id: commandesModules.id });
  if (!commandePayee) return;

  const lignes = await db
    .select({
      moduleId: lignesCommandeModules.moduleId,
      prixUnitaireCentimes: lignesCommandeModules.prixUnitaireCentimes,
    })
    .from(lignesCommandeModules)
    .where(eq(lignesCommandeModules.commandeId, commandeId));

  for (const ligne of lignes) {
    await db
      .insert(abonnementsModules)
      .values({
        clientId: commande.clientId,
        moduleId: ligne.moduleId,
        prixMensuelCentimes: ligne.prixUnitaireCentimes,
        stripeSubscriptionId,
      })
      .onConflictDoUpdate({
        target: [abonnementsModules.clientId, abonnementsModules.moduleId],
        set: {
          actif: true,
          dateFin: null,
          prixMensuelCentimes: ligne.prixUnitaireCentimes,
          stripeSubscriptionId,
        },
      });
  }
}

// Constate le revenu d'une facture payée (création de l'abonnement ou
// échéance récurrente suivante) : une ligne par module ayant un auteur
// communautaire, part fixée à la confirmation du paiement (D4).
async function enregistrerRevenuFacture(stripeSubscriptionId: string) {
  const [commande] = await db
    .select({ id: commandesModules.id })
    .from(commandesModules)
    .where(eq(commandesModules.stripeSubscriptionId, stripeSubscriptionId))
    .limit(1);
  if (!commande) return;

  const lignes = await db
    .select({
      moduleId: lignesCommandeModules.moduleId,
      prixUnitaireCentimes: lignesCommandeModules.prixUnitaireCentimes,
      auteurId: modules.auteurId,
    })
    .from(lignesCommandeModules)
    .innerJoin(modules, eq(modules.id, lignesCommandeModules.moduleId))
    .where(eq(lignesCommandeModules.commandeId, commande.id));

  for (const ligne of lignes) {
    if (!ligne.auteurId) continue;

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

// Résiliation (annulation, échec de paiement persistant...) : désactive
// les abonnements sans supprimer l'historique de revenu déjà constaté.
async function resilierAbonnementsModule(stripeSubscriptionId: string) {
  await db
    .update(abonnementsModules)
    .set({ actif: false, dateFin: new Date() })
    .where(eq(abonnementsModules.stripeSubscriptionId, stripeSubscriptionId));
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
  if (!signature) {
    return NextResponse.json(
      { error: "Signature Stripe manquante" },
      { status: 400 },
    );
  }

  let evenement: Stripe.Event;
  try {
    evenement = obtenirStripe().webhooks.constructEvent(
      corps,
      signature,
      cleWebhook,
    );
  } catch (err) {
    if (err instanceof Stripe.errors.StripeSignatureVerificationError) {
      return NextResponse.json(
        { error: "Signature invalide" },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "Erreur webhook Stripe" },
      { status: 500 },
    );
  }

  // Idempotence : vérifier si l'event_id a déjà été traité
  // (race condition possible : deux webhooks parallèles pour le même événement).
  try {
    await db.insert(webhooksStripeTraites).values({
      eventId: evenement.id,
      type: evenement.type,
      payload: evenement.data.object as unknown as Record<string, unknown>,
    });
  } catch (err) {
    // Code 23505 = violation de contrainte UNIQUE (event_id déjà présent).
    // Dans ce cas, l'événement a déjà été traité par une requête concurrente :
    // on répond 200 sans le retraiter.
    if (
      err instanceof Error &&
      "code" in err &&
      (err as { code?: string }).code === "23505"
    ) {
      return NextResponse.json({ received: true, duplicate: true });
    }
    // Autre erreur DB : on la laisse remonter (500).
    throw err;
  }

  try {
  if (evenement.type === "checkout.session.completed") {
    const session = evenement.data.object as Stripe.Checkout.Session;
    const pagePubliqueId = session.metadata?.pagePubliqueId;

    if (pagePubliqueId) {
      await db
        .update(pagesPubliques)
        .set({ expireLe: calculerExpiration(joursValiditePages()) })
        .where(eq(pagesPubliques.id, pagePubliqueId));
    }

    // Appel à cotisation payé en ligne (lien généré par
    // POST /api/cotisations/[id]/paiement) : seule cette confirmation
    // signée par Stripe fait passer la cotisation à "payée", jamais la
    // création du lien elle-même.
    if (
      session.metadata?.type === "cotisation" &&
      session.metadata?.cotisationId
    ) {
      await db
        .update(cotisations)
        .set({ datePaiement: new Date().toISOString().slice(0, 10) })
        .where(
          and(
            eq(cotisations.id, session.metadata.cotisationId),
            isNull(cotisations.datePaiement),
          ),
        );
    }

    // Billetterie publique (vitrine) : création du/des billet(s) avec anti-surréservation
    // atomique (SELECT ... FOR UPDATE sur l'événement). Idempotent : le webhook
    // peut être rejoué, la réservation ne créera qu'un seul lot confirmé.
    // Idempotence emails/push : ce bloc n'est exécuté qu'une fois par event.id
    // grâce à l'insert webhooksStripeTraites (dédup 23505) en amont.
    if (session.metadata?.type === "billet" && session.metadata?.evenementId) {
      const evenementId = session.metadata.evenementId;
      const prixCentimes = Number(session.metadata.prix ?? "0");
      const contactId = session.metadata.contactId || null;
      const source = session.metadata.source ?? "vitrine";
      // T2-b1 : quantité multi-billets (metadata T2-a). Défaut 1 = rétrocompat sessions legacy.
      const quantiteBrute = Number(session.metadata.quantite ?? "1");
      const quantite = Number.isFinite(quantiteBrute)
        ? Math.min(10, Math.max(1, Math.trunc(quantiteBrute)))
        : 1;
      const tarifIdBrut = session.metadata.tarifId;
      const tarifId = typeof tarifIdBrut === "string" && tarifIdBrut.trim() !== "" ? tarifIdBrut : null;

      // Vérification de cohérence : le montant Stripe doit correspondre au prix attendu.
      if (session.amount_total === prixCentimes && prixCentimes > 0) {
        // Vérification payment_status === "paid" (P2-2 : paiements asynchrones SEPA).
        // Sans cette garde, un prélèvement SEPA en attente créerait un billet sans encaissement.
        const payee =
          session.payment_status === "paid" || session.status === "complete";
        if (payee) {
          try {
            // Prix unitaire (euros) : metadata.prix = total centimes (T2-a).
            const prixUnitaireEuros = (prixCentimes / quantite) / 100;
            // T2-d : références Stripe persistées pour fermer le remboursement de bout-en-bout.
            // - session.id (cs_...) est toujours présent sur une Checkout Session.
            // - session.payment_intent est soit une string (pi_...), soit un objet PaymentIntent expandable
            //   (on lit .id), soit null/absent (paiement asynchrone non résolu / mode sans PI) => null.
            // Défensif : on accepte les deux formes Stripe sans lever d'erreur (backward-compat).
            const stripeSessionId = typeof session.id === "string" && session.id.length > 0 ? session.id : null;
            const paymentIntentBrut = (session as unknown as { payment_intent?: unknown }).payment_intent;
            const stripePaymentIntentId =
              typeof paymentIntentBrut === "string" && paymentIntentBrut.length > 0
                ? paymentIntentBrut
                : paymentIntentBrut &&
                    typeof paymentIntentBrut === "object" &&
                    typeof (paymentIntentBrut as { id?: unknown }).id === "string" &&
                    ((paymentIntentBrut as { id: string }).id.length > 0)
                  ? (paymentIntentBrut as { id: string }).id
                  : null;
            const reservation = await reserverBilletAvecGestionCapacite({
              evenementId,
              contactId,
              prix: prixUnitaireEuros,
              source,
              quantite,
              tarifId,
              stripeSessionId,
              stripePaymentIntentId,
            });

            // Confirmation post-paiement (GAP-1 #4) : email Brevo + push staff.
            // Dégradation silencieuse si Brevo/VAPID absents (D13) ; ne doit
            // jamais faire échouer le webhook (le billet est déjà créé).
            const billetsConfirmes = (reservation?.billets ?? []).filter((b) => b.statut === "confirme");
            if (reservation && billetsConfirmes.length > 0) {
              try {
                const [evt] = await db
                  .select({
                    nom: evenements.nom,
                    date: evenements.date,
                    lieuId: evenements.lieuId,
                  })
                  .from(evenements)
                  .where(eq(evenements.id, evenementId))
                  .limit(1);

                let lieuNom: string | null = null;
                if (evt?.lieuId) {
                  const [lieu] = await db
                    .select({ nom: lieux.nom })
                    .from(lieux)
                    .where(eq(lieux.id, evt.lieuId))
                    .limit(1);
                  lieuNom = lieu?.nom ?? null;
                }

                const contact =
                  contactId
                    ? (
                        await db
                          .select({ nom: contacts.nom, email: contacts.email })
                          .from(contacts)
                          .where(eq(contacts.id, contactId))
                          .limit(1)
                      )[0]
                    : undefined;

                const nomEvenement = evt?.nom ?? "Événement";
                const dateEvenement = evt?.date ?? "";
                const nombreBillets = billetsConfirmes.length;
                let tarifLibelle: string | null = null;
                if (tarifId) {
                  const [tarif] = await db
                    .select({ libelle: tarifsBillets.libelle })
                    .from(tarifsBillets)
                    .where(eq(tarifsBillets.id, tarifId))
                    .limit(1);
                  tarifLibelle = tarif?.libelle ?? null;
                }
                const message = construireMessageConfirmationBillet({
                  nomEvenement,
                  dateEvenement,
                  lieuNom,
                  nomContact: contact?.nom ?? null,
                  montantEuros: prixCentimes / 100,
                  quantite: nombreBillets,
                  tarifLibelle,
                });

                if (contact?.email) {
                  await envoyerEmailBrevo({
                    destinataire: contact.email,
                    nomDestinataire: contact.nom,
                    sujet: message.sujet,
                    texte: message.texte,
                  });
                }

                // Push staff (notifier existant) : notification billetterie.
                // Les abonnements push sont côté utilisateurs (staff) ; notifier()
                // ne cible que les abonnés staff (dégradation silencieuse sinon).
                const billetReference = billetsConfirmes[0] ?? reservation.billet;
                await notifier("billetterie", {
                  titre: "Billet confirmé",
                  corps: `${nombreBillets} billet(s) confirmé(s) pour « ${nomEvenement} »${contact?.nom ? ` (${contact.nom})` : ""}.`,
                  url: `/billets/${billetReference.id}`,
                });
              } catch (erreurNotification) {
                // Degradation silencieuse : la confirmation ne doit pas invalider le webhook.
                console.error("[stripe-webhook] Confirmation billet (email/push) AcchouAce :", erreurNotification);
              }

              // Increment compteur code promo (v1.2) : atomique, une seule fois grace au claim idempotence.
              const codePromoMetadata = typeof session.metadata?.codePromo === "string"
                ? session.metadata.codePromo.trim().toUpperCase()
                : "";
              if (codePromoMetadata) {
                await db
                  .update(codesPromo)
                  .set({ utilisations: sql`${codesPromo.utilisations} + 1` })
                  .where(eq(codesPromo.code, codePromoMetadata));
              }
            } else if (!reservation) {
              // Evenement introuvable (reservation null) : log, webhook 200 maintenu.
              console.error("[stripe-webhook] RAcservation billet impossible (AcvAcnement introuvable)", { evenementId, eventId: evenement.id });
            }
          } catch (erreurReservation) {
            // T2-b1 : échec réservation (ex. course capacité/DB). La transaction interne
            // est rollback ; on log et on maintient le webhook 200 (dégradation, pas de 5xx
            // Stripe en boucle). Le claim idempotence est déjà posé : pas de retry auto.
            console.error("[stripe-webhook] Réservation billet échouée (rollback, webhook 200 maintenu) :", erreurReservation);
          }
        }
      }
    }

    // Don public (vitrine) : création du don. Idempotent par nature (chaque session
    // Checkout a un ID unique, mais on ne déduplique pas ici car un donateur peut
    // faire plusieurs dons d'affilée — le webhook créera plusieurs lignes, ce qui
    // est le comportement souhaité).
    if (session.metadata?.type === "don") {
      const montantCentimes = Number(session.metadata.montant ?? "0");
      const donateurId = session.metadata.donateurId || null;
      const commentaire = session.metadata.commentaire || null;

      // Vérification payment_status === "paid" (P2-2 : paiements asynchrones).
      const payee =
        session.payment_status === "paid" || session.status === "complete";
      if (payee && montantCentimes > 0) {
        await db.insert(dons).values({
          donateurId,
          montant: (montantCentimes / 100).toString(),
          dateDon: new Date().toISOString().slice(0, 10),
          commentaire,
        });
      }
    }

    const commandeModuleId = session.metadata?.commandeModuleId;
    const stripeSubscriptionId =
      typeof session.subscription === "string"
        ? session.subscription
        : session.subscription?.id;
    if (commandeModuleId && stripeSubscriptionId) {
      await demarrerAbonnementsModule(commandeModuleId, stripeSubscriptionId);
    }
  }

  // Chaque échéance payée, la première comme les suivantes : voir
  // enregistrerRevenuFacture (le détail des lignes vient de la commande,
  // pas de la facture Stripe elle-même, plus simple que de ré-agréger les
  // lignes de facture par module).
  if (evenement.type === "invoice.paid") {
    const invoice = evenement.data.object as Stripe.Invoice;
    const brut = invoice.parent?.subscription_details?.subscription;
    const stripeSubscriptionId = typeof brut === "string" ? brut : brut?.id;
    if (stripeSubscriptionId) {
      await enregistrerRevenuFacture(stripeSubscriptionId);
    }
  }

  if (evenement.type === "customer.subscription.deleted") {
    const subscription = evenement.data.object as Stripe.Subscription;
    await resilierAbonnementsModule(subscription.id);
  }

    return NextResponse.json({ received: true });
  } catch (err) {
    // Libérer le claim pour permettre le retry Stripe si le traitement échoue.
    await db
      .delete(webhooksStripeTraites)
      .where(eq(webhooksStripeTraites.eventId, evenement.id))
      .catch(() => {});
    throw err;
  }
}
