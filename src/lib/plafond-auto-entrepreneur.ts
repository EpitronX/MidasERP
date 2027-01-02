import type { ActiviteAutoEntrepreneur } from "@/lib/urssaf";

// Seuils 2026 vérifiés en ligne le 27/12/2026 (legisocial.fr). À revoir
// chaque année civile. Le régime micro-entreprise comme la franchise en
// base de TVA sont assis sur le chiffre d'affaires ENCAISSÉ dans l'année
// civile (pas facturé), d'où le rapprochement avec les mouvements
// d'entrée de trésorerie (src/lib/livre-recettes.ts) plutôt qu'avec les
// factures émises.
export const PLAFOND_MICRO_ENTREPRISE: Record<ActiviteAutoEntrepreneur, number> = {
  vente_marchandises: 188_700,
  prestations_bic: 77_700,
  prestations_bnc: 77_700,
  liberale_cipav: 77_700,
};

// Seuil de base / seuil majoré (tolérance deux années civiles
// consécutives avant de perdre la franchise) de l'art. 293 B du CGI.
export const SEUILS_FRANCHISE_TVA: Record<
  ActiviteAutoEntrepreneur,
  { base: number; majore: number }
> = {
  vente_marchandises: { base: 85_000, majore: 93_500 },
  prestations_bic: { base: 37_500, majore: 41_250 },
  prestations_bnc: { base: 37_500, majore: 41_250 },
  liberale_cipav: { base: 37_500, majore: 41_250 },
};

export type AlerteSeuil = {
  type: "micro_entreprise" | "franchise_tva_base" | "franchise_tva_majore";
  seuil: number;
  chiffreAffairesEncaisse: number;
  depasse: boolean;
  tauxAtteint: number; // pourcentage du seuil déjà atteint, arrondi
};

export function evaluerSeuilsAutoEntrepreneur(
  chiffreAffairesEncaisse: number,
  activite: ActiviteAutoEntrepreneur,
): AlerteSeuil[] {
  const plafondMicro = PLAFOND_MICRO_ENTREPRISE[activite];
  const { base, majore } = SEUILS_FRANCHISE_TVA[activite];

  const alerte = (
    type: AlerteSeuil["type"],
    seuil: number,
  ): AlerteSeuil => ({
    type,
    seuil,
    chiffreAffairesEncaisse,
    depasse: chiffreAffairesEncaisse > seuil,
    tauxAtteint: Math.round((chiffreAffairesEncaisse / seuil) * 100),
  });

  return [
    alerte("franchise_tva_base", base),
    alerte("franchise_tva_majore", majore),
    alerte("micro_entreprise", plafondMicro),
  ];
}
