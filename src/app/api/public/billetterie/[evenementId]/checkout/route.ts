import { and, eq, sql } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { billets, codesPromo, evenements, tarifsBillets } from "@/db/schema-metier";
import { obtenirStripe, stripeConfigure } from "@/lib/stripe";
import { validerCorps } from "@/lib/validation";
import { resoudrePrixCheckout } from "@/lib/tarifs-billets";
import { normaliserCodePromo, resoudreRemise } from "@/lib/codes-promo";
import { z } from "zod";

// Schema v2 (rétrocompatible) : tarifId+quantite (grille tarifaire) OU prix (legacy).
const billetterieCheckoutSchema = z.object({
  // Prix en euros (legacy, ignoré quand un tarif est sélectionné).
  prix: z.number().positive("Le prix doit être positif").optional(),
  // Identifiant du tarif sélectionné (grille tarifaire v1.2).
  tarifId: z.string().uuid("Identifiant de tarif invalide").nullable().optional(),
  // Quantité de billets (1..10).
  quantite: z.number().int().min(1).max(10).optional().default(1),
  // Identifiant du contact si connu (optionnel, pour pré-remplir).
  contactId: z.string().uuid().nullable().optional(),
  // Source de la vente (ex. "vitrine", "billetterie").
  source: z.string().trim().max(200).nullable().optional(),
  // Code promo optionnel (v1.2). Normalise en MAJUSCULES cote serveur.
  codePromo: z.string().trim().min(1).max(64).optional(),
});

// Crée une session Stripe Checkout pour l'achat de billet(s) (mode "payment").
// Accessible sans authentification depuis la vitrine publique.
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
  const { prix, tarifId, quantite, contactId, source, codePromo } = validation.donnees;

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

  // Chargement des tarifs actifs de l'événement (grille tarifaire v1.2).
  const tarifsActifsBruts = await db
    .select({
      id: tarifsBillets.id,
      libelle: tarifsBillets.libelle,
      prix: tarifsBillets.prix,
      quota: tarifsBillets.quota,
      actif: tarifsBillets.actif,
    })
    .from(tarifsBillets)
    .where(and(eq(tarifsBillets.evenementId, evenementId), eq(tarifsBillets.actif, true)));

  // Comptage des ventes par tarif (pour contrôle quota). Uniquement si grille présente.
  const ventesParTarif = new Map<string, number>();
  if (tarifsActifsBruts.length > 0) {
    const compteurs = await db
      .select({
        tarifId: billets.tarifId,
        valeur: sql<number>`count(*)::int`,
      })
      .from(billets)
      .where(
        and(
          eq(billets.evenementId, evenementId),
          eq(billets.statut, "confirme"),
        ),
      )
      .groupBy(billets.tarifId);
    for (const row of compteurs) {
      if (row.tarifId) ventesParTarif.set(row.tarifId, row.valeur);
    }
  }

  const tarifsActifs = tarifsActifsBruts.map((t) => ({
    id: t.id,
    libelle: t.libelle,
    prixCentimes: Math.round(Number(t.prix)),
    quota: t.quota,
    actif: t.actif,
    placesVendues: ventesParTarif.get(t.id) ?? 0,
  }));

  // Résolution du prix côté serveur (correctif sécurité prix libre).
  const resolution = resoudrePrixCheckout({
    tarifsActifs,
    tarifId: tarifId ?? null,
    prixSaisiEuros: prix ?? null,
    quantite,
  });

  if (!resolution.ok) {
    return NextResponse.json({ error: resolution.erreur }, { status: resolution.statut });
  }

  // Resolution code promo (v1.2) : applique APRES resolution du prix serveur (tarif prioritaire).
  const codePromoNormalise = normaliserCodePromo(codePromo);
  let codePromoEnregistrement: {
    type: "pourcentage" | "montant";
    valeur: number;
    evenementId: string | null;
    dateExpiration: Date | null;
    maxUtilisations: number | null;
    utilisations: number;
    actif: boolean;
  } | null = null;
  if (codePromoNormalise) {
    const [lignePromo] = await db
      .select({
        type: codesPromo.type,
        valeur: codesPromo.valeur,
        evenementId: codesPromo.evenementId,
        dateExpiration: codesPromo.dateExpiration,
        maxUtilisations: codesPromo.maxUtilisations,
        utilisations: codesPromo.utilisations,
        actif: codesPromo.actif,
      })
      .from(codesPromo)
      .where(eq(codesPromo.code, codePromoNormalise))
      .limit(1);
    if (lignePromo) {
      codePromoEnregistrement = {
        type: lignePromo.type as "pourcentage" | "montant",
        valeur: Number(lignePromo.valeur),
        evenementId: lignePromo.evenementId ?? null,
        dateExpiration: lignePromo.dateExpiration ?? null,
        maxUtilisations: lignePromo.maxUtilisations ?? null,
        utilisations: lignePromo.utilisations,
        actif: lignePromo.actif,
      };
    }
  }

  const remise = resoudreRemise({
    code: codePromoNormalise,
    codePromo: codePromoEnregistrement,
    evenementIdCommande: evenementId,
    prixUnitaireCentimes: resolution.prixCentimes,
    quantite,
  });

  if (!remise.ok) {
    return NextResponse.json({ error: remise.erreur }, { status: remise.statut });
  }

  // Vérification anti-surréservation (quantité-aware). Contrôle atomique de la
  // capacité via verrou de ligne sur l'événement (même principe que
  // reserverBilletAvecGestionCapacite) pour empêcher le surbooking en concurrence.
  // La création réelle du/des billet(s) reste dans le webhook (intact).
  if (evenement.capacite !== null && evenement.capacite > 0) {
    const depassement = await db.transaction(async (tx) => {
      const lignesEvt = await tx.execute<{ capacite: number | null }>(sql`
        SELECT capacite FROM evenements WHERE id = ${evenementId} FOR UPDATE
      `);
      const evt = lignesEvt[0];
      if (!evt || evt.capacite === null) return false;
      const [{ valeur: nombreConfirmes }] = await tx
        .select({ valeur: sql<number>`count(*)::int` })
        .from(billets)
        .where(and(eq(billets.evenementId, evenementId), eq(billets.statut, "confirme")));
      return nombreConfirmes + quantite > evt.capacite;
    });

    if (depassement) {
      return NextResponse.json(
        { error: "Événement complet — liste d'attente uniquement" },
        { status: 409 },
      );
    }
  } else {
    // Pas de jauge : on garde le comportement actuel (pas de blocage capacité).
  }

  // Dégradation propre si Stripe n'est pas configuré (règle projet D13).
  if (!stripeConfigure()) {
    return NextResponse.json(
      { error: "Paiement non configuré (STRIPE_SECRET_KEY absent)" },
      { status: 503 },
    );
  }

  const prixUnitaireCentimes = resolution.prixCentimes;
  const montantTotalCentimes = remise.prixFinalTotalCentimes;
  const origine = `https://${request.headers.get("host")}`;

  // Facturation Stripe : si remise active, on facture le total remisé exact (quantity 1)
  // pour garantir amount_total === metadata.prix meme en cas d'arrondi de repartition.
  const remiseActive = remise.codeApplique !== null;
  const stripeUnitAmount = remiseActive ? montantTotalCentimes : prixUnitaireCentimes;
  const stripeQuantity = remiseActive ? 1 : quantite;
  const descriptionQuantite = quantite > 1 ? ` (x${quantite})` : "";
  const descriptionRemise = remiseActive ? ` - code ${remise.codeApplique}` : "";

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
              description: `Événement du ${evenement.date}${descriptionQuantite}${descriptionRemise}`,
            },
            unit_amount: stripeUnitAmount,
          },
          quantity: stripeQuantity,
        },
      ],
      // Métadonnées critiques pour le webhook : type, evenementId, prix (TOTAL FINAL centimes).
      // Le webhook vérifie amount_total === metadata.prix et crée le(s) billet(s).
      // codePromo + prixRemise ajoutes pour tracabilite (v1.2).
      metadata: {
        type: "billet",
        evenementId,
        prix: montantTotalCentimes.toString(),
        contactId: contactId ?? "",
        source: source ?? "vitrine",
        tarifId: resolution.tarif?.id ?? tarifId ?? "",
        quantite: String(quantite),
        codePromo: remise.codeApplique ?? "",
        prixRemise: montantTotalCentimes.toString(),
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
