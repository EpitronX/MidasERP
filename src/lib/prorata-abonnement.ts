import { GRILLE_PALIERS } from "@/db/seed";

export type CycleFacturation = "mensuel" | "annuel";
export type Palier = "decouverte" | "essentiel" | "pro" | "custom";
export type TypeStructure = "association" | "pme" | "tiers_lieu";

export interface TarifPalier {
  prixMensuel: number | null;
  prixAnnuel: number | null;
}

export interface CalculProrataEntree {
  palierActuel: Palier;
  cycleActuel: CycleFacturation;
  palierNouveau: Palier;
  cycleNouveau: CycleFacturation;
  typeStructure: TypeStructure;
  dateFinActuelle: Date;
  dateCalcul: Date;
}

export interface CalculProrataResultat {
  joursRestants: number;
  differenceMensuelle: number;
  differenceAnnuelle: number;
  prorataMensuel: number;
  prorataAnnuel: number;
  montantTotal: number;
  sens: "credit" | "debit" | "neutre";
}

/**
 * Récupère les tarifs pour un palier et une structure donnés.
 * Retourne null si palier custom (tarif négocié).
 */
export function obtenirTarifs(palier: Palier, typeStructure: TypeStructure): TarifPalier {
  const grille = GRILLE_PALIERS.find(
    (p) => p.palier === palier && p.typeStructure === typeStructure,
  );
  if (!grille) {
    return { prixMensuel: null, prixAnnuel: null };
  }
  return {
    prixMensuel: grille.prixMensuel !== null ? Number(grille.prixMensuel) : null,
    prixAnnuel: grille.prixAnnuel !== null ? Number(grille.prixAnnuel) : null,
  };
}

/**
 * Calcule le nombre de jours restants entre dateCalcul et dateFinActuelle.
 * Minimum 0 (si dateFin déjà passée).
 */
export function calculerJoursRestants(dateFinActuelle: Date, dateCalcul: Date): number {
  const diffMs = dateFinActuelle.getTime() - dateCalcul.getTime();
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

/**
 * Calcule le prorata pour un changement de palier/cycle.
 * Logique D19 : facturation mensuelle/annuelle, annuel ≈ 10 mois.
 *
 * - Si upgrade (palier plus cher ou cycle plus avantageux) : débit (client doit payer)
 * - Si downgrade (palier moins cher) : crédit (client remboursé ou reporté)
 * - Si même tarif : neutre
 *
 * Le calcul se base sur la différence de tarif mensuel × jours restants / jours dans le mois
 * pour le mensuel, et différence de tarif annuel × jours restants / 365 pour l'annuel.
 * On retourne les deux calculs (mensuel et annuel) et le montant total selon le nouveau cycle.
 */
export function calculerProrata(entree: CalculProrataEntree): CalculProrataResultat {
  const {
    palierActuel,
    palierNouveau,
    cycleNouveau,
    typeStructure,
    dateFinActuelle,
    dateCalcul,
  } = entree;

  const tarifsActuel = obtenirTarifs(palierActuel, typeStructure);
  const tarifsNouveau = obtenirTarifs(palierNouveau, typeStructure);

  // Si l'un des paliers est custom (tarif null), on ne peut pas calculer
  if (
    tarifsActuel.prixMensuel === null ||
    tarifsActuel.prixAnnuel === null ||
    tarifsNouveau.prixMensuel === null ||
    tarifsNouveau.prixAnnuel === null
  ) {
    return {
      joursRestants: 0,
      differenceMensuelle: 0,
      differenceAnnuelle: 0,
      prorataMensuel: 0,
      prorataAnnuel: 0,
      montantTotal: 0,
      sens: "neutre",
    };
  }

  const joursRestants = calculerJoursRestants(dateFinActuelle, dateCalcul);
  if (joursRestants === 0) {
    return {
      joursRestants: 0,
      differenceMensuelle: 0,
      differenceAnnuelle: 0,
      prorataMensuel: 0,
      prorataAnnuel: 0,
      montantTotal: 0,
      sens: "neutre",
    };
  }

  // Différence de tarif mensuel (nouveau - actuel)
  const differenceMensuelle = tarifsNouveau.prixMensuel - tarifsActuel.prixMensuel;
  // Différence de tarif annuel (nouveau - actuel)
  const differenceAnnuelle = tarifsNouveau.prixAnnuel - tarifsActuel.prixAnnuel;

  // Prorata mensuel : différence mensuelle × jours restants / jours du mois courant
  const joursDansMois = new Date(dateCalcul.getFullYear(), dateCalcul.getMonth() + 1, 0).getDate();
  const prorataMensuel = Number((differenceMensuelle * joursRestants / joursDansMois).toFixed(2));

  // Prorata annuel : différence annuelle × jours restants / 365
  const prorataAnnuel = Number((differenceAnnuelle * joursRestants / 365).toFixed(2));

  // Montant total selon le nouveau cycle
  const montantTotal = cycleNouveau === "annuel" ? prorataAnnuel : prorataMensuel;

  let sens: "credit" | "debit" | "neutre" = "neutre";
  if (montantTotal > 0) sens = "debit";
  else if (montantTotal < 0) sens = "credit";

  return {
    joursRestants,
    differenceMensuelle,
    differenceAnnuelle,
    prorataMensuel,
    prorataAnnuel,
    montantTotal,
    sens,
  };
}

/**
 * Détermine si c'est un upgrade ou downgrade basé sur le prix mensuel de référence.
 */
export function determinerSensChangement(
  palierActuel: Palier,
  palierNouveau: Palier,
  typeStructure: TypeStructure,
): "upgrade" | "downgrade" | "neutre" {
  const tarifsActuel = obtenirTarifs(palierActuel, typeStructure);
  const tarifsNouveau = obtenirTarifs(palierNouveau, typeStructure);

  if (tarifsActuel.prixMensuel === null || tarifsNouveau.prixMensuel === null) {
    return "neutre";
  }

  if (tarifsNouveau.prixMensuel > tarifsActuel.prixMensuel) return "upgrade";
  if (tarifsNouveau.prixMensuel < tarifsActuel.prixMensuel) return "downgrade";
  return "neutre";
}