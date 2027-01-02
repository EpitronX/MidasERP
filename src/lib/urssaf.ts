// Taux de cotisations sociales auto-entrepreneur 2026, vérifiés en ligne
// le 27/12/2026 (legisocial.fr, "Cotisations sociales auto-entrepreneurs
// 2026"). À revérifier chaque année civile : ces taux sont revalorisés
// chaque 1er janvier.
export type ActiviteAutoEntrepreneur =
  | "vente_marchandises"
  | "prestations_bic"
  | "prestations_bnc"
  | "liberale_cipav";

export const TAUX_COTISATIONS_URSSAF_2026: Record<
  ActiviteAutoEntrepreneur,
  number
> = {
  vente_marchandises: 12.3,
  prestations_bic: 21.2,
  prestations_bnc: 25.6,
  liberale_cipav: 23.2,
};

export type CotisationUrssaf = {
  chiffreAffairesEncaisse: string;
  taux: number;
  montantCotisations: string;
  montantNet: string;
};

function arrondiCentimes(valeur: number): number {
  return Math.round(valeur * 100) / 100;
}

// Calcule les cotisations dues sur un chiffre d'affaires ENCAISSÉ (pas
// facturé : le régime micro-social est assis sur l'encaissement, voir
// note dans src/lib/plafond-auto-entrepreneur.ts). Ne couvre pas les
// dispositifs d'exonération/aide (ACRE, versement libératoire de l'impôt
// sur le revenu) : lacune à signaler, à cadrer séparément si besoin.
export function calculerCotisationsUrssaf(
  chiffreAffairesEncaisse: number,
  activite: ActiviteAutoEntrepreneur,
): CotisationUrssaf {
  const taux = TAUX_COTISATIONS_URSSAF_2026[activite];
  const montantCotisations = arrondiCentimes(
    chiffreAffairesEncaisse * (taux / 100),
  );
  const montantNet = arrondiCentimes(
    chiffreAffairesEncaisse - montantCotisations,
  );
  return {
    chiffreAffairesEncaisse: chiffreAffairesEncaisse.toFixed(2),
    taux,
    montantCotisations: montantCotisations.toFixed(2),
    montantNet: montantNet.toFixed(2),
  };
}
