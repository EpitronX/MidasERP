/**
 * Logique pure de resolution des codes promo billetterie (v1.2, GAP-1 #2).
 *
 * Regle de priorite : le tarif impose le prix unitaire serveur (T2-a)
 * PUIS la remise promo s'applique sur le prix resolu.
 * En mode legacy (prix libre, sans tarif), la remise s'applique sur le prix saisi.
 *
 * Montants en centimes entiers (jamais de flottant).
 */

export type TypeCodePromo = "pourcentage" | "montant";

export type CodePromoApplique = {
  type: TypeCodePromo;
  /** Pourcentage 1..100, ou montant fixe en centimes (entier >= 1). */
  valeur: number;
  /** NULL = applicable a tous les evenements. */
  evenementId: string | null;
  dateExpiration: Date | string | null;
  /** NULL = illimite. */
  maxUtilisations: number | null;
  utilisations: number;
  actif: boolean;
};

export type ResultatResolutionRemise =
  | {
      ok: true;
      /** Total final en centimes (apres remise), >= 50. */
      prixFinalTotalCentimes: number;
      /** Prix unitaire apres remise en centimes. */
      prixUnitaireRemiseCentimes: number;
      /** Montant total de la remise en centimes. */
      remiseCentimes: number;
      /** Code normalise applique, ou null si aucun code. */
      codeApplique: string | null;
    }
  | {
      ok: false;
      erreur: string;
      statut: 400;
    };

export type ParametresResolutionRemise = {
  /** Code saisi par le client (optionnel). */
  code?: string | null;
  /** Enregistrement du code promo resolu en base (null = inconnu). */
  codePromo?: CodePromoApplique | null;
  /** Evenement cible de la commande. */
  evenementIdCommande: string;
  /** Prix unitaire en centimes (deja resolu par tarifs-billets / legacy). */
  prixUnitaireCentimes: number;
  /** Quantite de billets (entier >= 1). */
  quantite: number;
  /** Date de reference (pour tests). Par defaut: maintenant. */
  maintenant?: Date;
};

/** Normalise un code promo saisi (trim + MAJUSCULES). Retourne null si vide/absent. */
export function normaliserCodePromo(code?: string | null): string | null {
  if (typeof code !== "string") return null;
  const normalise = code.trim().toUpperCase();
  return normalise.length > 0 ? normalise : null;
}

function estExpire(dateExpiration: Date | string | null, maintenant: Date): boolean {
  if (dateExpiration === null || dateExpiration === undefined) return false;
  const d = typeof dateExpiration === "string" ? new Date(dateExpiration) : dateExpiration;
  if (Number.isNaN(d.getTime())) return false;
  // Expire strictement apres la date d'expiration.
  return maintenant.getTime() > d.getTime();
}

/**
 * Resout le prix final apres application eventuelle d'un code promo.
 *
 * - Sans code : retourne le total d'origine (pas de remise), OK.
 * - Avec code : valide l'eligibilite puis applique la remise sur le prix
 *   unitaire deja resolu (tarif serveur ou legacy). Le prix client n'est
 *   jamais pris en confiance ici (le prixUnitaireCentimes vient du serveur).
 */
export function resoudreRemise(params: ParametresResolutionRemise): ResultatResolutionRemise {
  const codeNormalise = normaliserCodePromo(params.code);
  const quantite =
    typeof params.quantite === "number" && Number.isFinite(params.quantite)
      ? Math.trunc(params.quantite)
      : NaN;
  const prixUnitaireCentimes = params.prixUnitaireCentimes;

  if (!Number.isInteger(prixUnitaireCentimes) || prixUnitaireCentimes < 1) {
    return { ok: false, erreur: "Prix unitaire invalide", statut: 400 };
  }
  if (!Number.isInteger(quantite) || quantite < 1) {
    return { ok: false, erreur: "Quantite invalide", statut: 400 };
  }

  const totalAvantRemise = prixUnitaireCentimes * quantite;

  // Pas de code : comportement inchange (legacy/T2-a preserve).
  if (codeNormalise === null) {
    return {
      ok: true,
      prixFinalTotalCentimes: totalAvantRemise,
      prixUnitaireRemiseCentimes: prixUnitaireCentimes,
      remiseCentimes: 0,
      codeApplique: null,
    };
  }

  const promo = params.codePromo;
  if (!promo) {
    return { ok: false, erreur: "Code promo invalide ou inconnu", statut: 400 };
  }
  if (!promo.actif) {
    return { ok: false, erreur: "Ce code promo n'est plus actif", statut: 400 };
  }

  const maintenant = params.maintenant ?? new Date();
  if (estExpire(promo.dateExpiration, maintenant)) {
    return { ok: false, erreur: "Ce code promo est expire", statut: 400 };
  }

  if (promo.maxUtilisations !== null && promo.maxUtilisations !== undefined) {
    if (!Number.isInteger(promo.maxUtilisations) || promo.maxUtilisations < 0) {
      return { ok: false, erreur: "Code promo invalide (quota)", statut: 400 };
    }
    if (promo.utilisations >= promo.maxUtilisations) {
      return { ok: false, erreur: "Ce code promo a atteint son nombre maximum d'utilisations", statut: 400 };
    }
  }

  // Portee evenement : null = global, sinon doit correspondre.
  if (promo.evenementId !== null && promo.evenementId !== params.evenementIdCommande) {
    return { ok: false, erreur: "Ce code promo ne s'applique pas a cet evenement", statut: 400 };
  }

  // Validation du type/valeur.
  if (promo.type !== "pourcentage" && promo.type !== "montant") {
    return { ok: false, erreur: "Code promo invalide (type)", statut: 400 };
  }

  const valeur = typeof promo.valeur === "number" ? promo.valeur : Number(promo.valeur);
  if (!Number.isFinite(valeur)) {
    return { ok: false, erreur: "Code promo invalide (valeur)", statut: 400 };
  }

  let totalApresRemise: number;
  if (promo.type === "pourcentage") {
    if (!Number.isInteger(valeur) || valeur < 1 || valeur > 100) {
      return { ok: false, erreur: "Code promo invalide (pourcentage)", statut: 400 };
    }
    // Pourcentage applique sur le prix unitaire, arrondi au centime.
    const prixUnitaireRemise = Math.round(prixUnitaireCentimes * (1 - valeur / 100));
    totalApresRemise = prixUnitaireRemise * quantite;
  } else {
    // Montant fixe en centimes, retranche du total.
    if (!Number.isInteger(valeur) || valeur < 1) {
      return { ok: false, erreur: "Code promo invalide (montant)", statut: 400 };
    }
    totalApresRemise = totalAvantRemise - valeur;
    if (totalApresRemise <= 0) {
      return { ok: false, erreur: "La remise est superieure au montant total", statut: 400 };
    }
  }

  // Contrainte Stripe : minimum 50 centimes.
  if (totalApresRemise < 50) {
    return {
      ok: false,
      erreur: "Le montant apres remise doit etre d'au moins 0,50 EUR",
      statut: 400,
    };
  }

  if (!Number.isInteger(totalApresRemise) || totalApresRemise < 1) {
    return { ok: false, erreur: "Montant apres remise invalide", statut: 400 };
  }

  const remiseCentimes = totalAvantRemise - totalApresRemise;
  // Prix unitaire remisé derive du total (repartition uniforme) pour l'affichage.
  const prixUnitaireRemiseCentimes = Math.round(totalApresRemise / quantite);

  return {
    ok: true,
    prixFinalTotalCentimes: totalApresRemise,
    prixUnitaireRemiseCentimes,
    remiseCentimes,
    codeApplique: codeNormalise,
  };
}
