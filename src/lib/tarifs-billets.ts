/**
 * Logique pure de résolution du prix pour le checkout billetterie (v1.2, GAP-1 #1).
 *
 * Correctif sécurité "prix libre" : quand une grille tarifaire existe pour
 * l'événement, le prix est IMPOSÉ côté serveur par le tarif choisi (le montant
 * envoyé par le client est ignoré). Le comportement legacy (prix saisi libre)
 * n'est conservé QUE pour les événements sans aucun tarif actif.
 *
 * Montants en centimes entiers (jamais de flottant).
 */

export type TarifBillet = {
  id: string;
  libelle: string;
  /** Prix unitaire en centimes (entier >= 1). */
  prixCentimes: number;
  /** Quota de places (NULL/undefined = illimité). */
  quota: number | null;
  actif: boolean;
  /** Nombre de places déjà vendues/confirmées sur ce tarif (pour contrôle quota). */
  placesVendues?: number;
};

export type SourcePrix = "tarif" | "legacy";

export type ResultatResolutionPrix =
  | {
      ok: true;
      prixCentimes: number;
      source: SourcePrix;
      tarif?: TarifBillet;
    }
  | {
      ok: false;
      erreur: string;
      /** Code HTTP suggéré. */
      statut: 400 | 404 | 409;
    };

export type ParametresResolutionPrix = {
  tarifsActifs: TarifBillet[];
  tarifId?: string | null;
  /** Prix saisi par le client en euros (legacy, ignoré si un tarif s'applique). */
  prixSaisiEuros?: number | null;
  /** Quantité demandée (pour contrôle quota). Défaut 1. */
  quantite?: number;
};

/**
 * Résout le prix unitaire (centimes) à facturer pour un checkout.
 *
 * Règles :
 * - (a) Événement avec au moins un tarif actif : un tarifId valide et actif est
 *   requis ; le prix du tarif est imposé (prix client ignoré). Tarif introuvable,
 *   inactif ou quota épuisé => erreur.
 * - (b) Événement sans tarif actif : comportement legacy (prix saisi client,
 *   > 0) préservé pour ne pas régresser la démo actuelle.
 */
export function resoudrePrixCheckout(
  params: ParametresResolutionPrix,
): ResultatResolutionPrix {
  const { tarifsActifs, tarifId, prixSaisiEuros } = params;
  const quantite =
    typeof params.quantite === "number" && Number.isFinite(params.quantite)
      ? Math.trunc(params.quantite)
      : 1;

  const tarifs = tarifsActifs.filter((t) => t.actif);

  // (a) Grille tarifaire présente : le tarif impose le prix.
  if (tarifs.length > 0) {
    if (typeof tarifId !== "string" || tarifId.trim().length === 0) {
      return {
        ok: false,
        erreur: "Veuillez sélectionner un tarif",
        statut: 400,
      };
    }

    const tarif = tarifs.find((t) => t.id === tarifId);
    if (!tarif) {
      return {
        ok: false,
        erreur: "Tarif introuvable ou inactif",
        statut: 400,
      };
    }

    if (!Number.isInteger(tarif.prixCentimes) || tarif.prixCentimes < 1) {
      return {
        ok: false,
        erreur: "Tarif invalide (prix)",
        statut: 400,
      };
    }

    // (c) Quota : si un quota est défini, il doit rester assez de places.
    if (tarif.quota !== null && tarif.quota !== undefined) {
      if (!Number.isInteger(tarif.quota) || tarif.quota < 0) {
        return { ok: false, erreur: "Tarif invalide (quota)", statut: 400 };
      }
      const vendues = typeof tarif.placesVendues === "number" ? tarif.placesVendues : 0;
      const restantes = tarif.quota - vendues;
      if (restantes < quantite) {
        return {
          ok: false,
          erreur: "Tarif épuisé",
          statut: 400,
        };
      }
    }

    return {
      ok: true,
      prixCentimes: tarif.prixCentimes,
      source: "tarif",
      tarif,
    };
  }

  // (b) Aucun tarif actif : legacy prix libre (compat démo actuelle).
  if (typeof prixSaisiEuros !== "number" || !Number.isFinite(prixSaisiEuros) || prixSaisiEuros <= 0) {
    return {
      ok: false,
      erreur: "Le prix doit être un montant positif",
      statut: 400,
    };
  }

  const prixCentimes = Math.round(prixSaisiEuros * 100);
  if (!Number.isInteger(prixCentimes) || prixCentimes < 1) {
    return {
      ok: false,
      erreur: "Le prix doit être un montant positif",
      statut: 400,
    };
  }

  return {
    ok: true,
    prixCentimes,
    source: "legacy",
  };
}

/** Convertit un prix en centimes (entier) vers un libellé euros "12,50 €" (fr-FR). */
export function formaterPrixCentimes(centimes: number): string {
  const euros = centimes / 100;
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(euros);
}
