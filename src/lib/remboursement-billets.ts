export type StatutBilletRemboursable = "confirme" | "liste_attente" | "annule" | "rembourse" | (string & {});

export type PeutRembourserBilletParams = {
  statutBillet: StatutBilletRemboursable;
  dejaRembourse: boolean;
  stripeSessionIdPresent?: boolean;
  stripePaymentIntentIdPresent?: boolean;
};

export type PeutRembourserBilletResultat =
  | { ok: true }
  | { ok: false; erreur: string; statut: number };

/**
 * Détermine si un billet peut être remboursé (logique pure, sans DB/Stripe).
 * Seuls les billets confirmés, non déjà remboursés, avec une référence de
 * paiement Stripe (session ou payment_intent) sont remboursables.
 */
export function peutRembourserBillet(
  params: PeutRembourserBilletParams,
): PeutRembourserBilletResultat {
  if (params.dejaRembourse || params.statutBillet === "rembourse") {
    return { ok: false, erreur: "Ce billet a déjà été remboursé", statut: 409 };
  }

  if (params.statutBillet !== "confirme") {
    return {
      ok: false,
      erreur: "Le billet n'est pas confirm\u00e9, impossible de le rembourser",
      statut: 400,
    };
  }

  const aReferenceStripe =
    params.stripeSessionIdPresent === true || params.stripePaymentIntentIdPresent === true;
  if (!aReferenceStripe) {
    return {
      ok: false,
      erreur:
        "Aucune r\u00e9f\u00e9rence de paiement Stripe associ\u00e9e \u00e0 ce billet : remboursement impossible.",
      statut: 409,
    };
  }

  return { ok: true };
}

/**
 * Convertit un prix billet (euros, numeric/decimal en string ou number) en centimes entiers.
 * Retourne null si le montant est invalide ou <= 0.
 */
export function montantBilletEnCentimes(prix: string | number | null | undefined): number | null {
  if (prix === null || prix === undefined) return null;
  const valeur = typeof prix === "number" ? prix : Number(prix);
  if (!Number.isFinite(valeur) || valeur <= 0) return null;
  const centimes = Math.round(valeur * 100);
  if (!Number.isInteger(centimes) || centimes < 1) return null;
  return centimes;
}
