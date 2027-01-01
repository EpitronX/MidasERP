/**
 * Rendu monnaie caisse — montants → détail billets/pièces à rendre (raccourcis 10/20/50€)
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

// Dénominations euros (billets + pièces) ordre décroissant
const DENOMINATIONS_EUR = [
  { valeur: 500, type: 'billet', label: '500 €' },
  { valeur: 200, type: 'billet', label: '200 €' },
  { valeur: 100, type: 'billet', label: '100 €' },
  { valeur: 50, type: 'billet', label: '50 €' },
  { valeur: 20, type: 'billet', label: '20 €' },
  { valeur: 10, type: 'billet', label: '10 €' },
  { valeur: 5, type: 'billet', label: '5 €' },
  { valeur: 2, type: 'piece', label: '2 €' },
  { valeur: 1, type: 'piece', label: '1 €' },
  { valeur: 0.5, type: 'piece', label: '0,50 €' },
  { valeur: 0.2, type: 'piece', label: '0,20 €' },
  { valeur: 0.1, type: 'piece', label: '0,10 €' },
  { valeur: 0.05, type: 'piece', label: '0,05 €' },
  { valeur: 0.02, type: 'piece', label: '0,02 €' },
  { valeur: 0.01, type: 'piece', label: '0,01 €' },
] as const;

export type Denomination = typeof DENOMINATIONS_EUR[number];

export type DetailRendu = {
  denomination: Denomination;
  quantite: number;
  montant: number;        // quantite * valeur
};

export type ResultatRendu = {
  montantTotal: number;           // montant à rendre
  details: DetailRendu[];         // seulement quantite > 0
  nbTotalPieces: number;          // somme quantités
  raccourcis: RaccourciRendu[];   // combinaisons pratiques (10/20/50€)
};

export type RaccourciRendu = {
  label: string;                  // ex: "1× 20€ + 1× 10€"
  montant: number;                // 30
  pieces: number;                 // 2
  detail: DetailRendu[];
};

const RACCOURCIS_CIBLES = [10, 20, 50, 100]; // montants cibles pour raccourcis

/**
 * Calcule le rendu monnaie optimal (algorithme glouton - optimal pour système canonique EUR)
 */
export function calculerRenduMonnaie(montant: number): ResultatRendu {
  if (montant <= 0) {
    return { montantTotal: 0, details: [], nbTotalPieces: 0, raccourcis: [] };
  }
  
  // Travaille en centimes pour éviter erreurs float
  let restantCentimes = Math.round(montant * 100);
  const details: DetailRendu[] = [];
  
  for (const denom of DENOMINATIONS_EUR) {
    const valeurCentimes = Math.round(denom.valeur * 100);
    if (restantCentimes >= valeurCentimes) {
      const quantite = Math.floor(restantCentimes / valeurCentimes);
      details.push({
        denomination: denom,
        quantite,
        montant: arrondir(quantite * denom.valeur),
      });
      restantCentimes -= quantite * valeurCentimes;
    }
  }
  
  const nbTotalPieces = details.reduce((sum, d) => sum + d.quantite, 0);
  const raccourcis = genererRaccourcis(details);
  
  return {
    montantTotal: montant,
    details,
    nbTotalPieces,
    raccourcis,
  };
}

/**
 * Génère des raccourcis pratiques pour montants courants (10, 20, 50, 100€)
 */
function genererRaccourcis(details: DetailRendu[]): RaccourciRendu[] {
  const raccourcis: RaccourciRendu[] = [];
  
  for (const cible of RACCOURCIS_CIBLES) {
    // Essaie de composer le montant cible avec les pièces disponibles
    const composition = composerMontant(cible, details);
    if (composition) {
      raccourcis.push(composition);
    }
  }
  
  return raccourcis;
}

/**
 * Essaie de composer un montant cible à partir du détail du rendu
 * Retourne la combinaison avec le moins de pièces
 */
function composerMontant(cible: number, details: DetailRendu[]): RaccourciRendu | null {
  // Filtre dénominations disponibles (quantité > 0)
  const dispo = details
    .filter(d => d.quantite > 0)
    .sort((a, b) => b.denomination.valeur - a.denomination.valeur);
  
  if (dispo.length === 0) return null;
  
  // Recherche gloutonne pour le montant cible
  let restant = cible;
  const selection: DetailRendu[] = [];
  
  for (const d of dispo) {
    const maxPossible = Math.min(d.quantite, Math.floor(restant / d.denomination.valeur));
    if (maxPossible > 0) {
      selection.push({
        ...d,
        quantite: maxPossible,
        montant: arrondir(maxPossible * d.denomination.valeur),
      });
      restant -= maxPossible * d.denomination.valeur;
    }
    if (restant <= 0.001) break; // atteint (avec marge float)
  }
  
  if (Math.abs(restant) > 0.001) return null; // impossible de composer exactement
  
  const pieces = selection.reduce((s, d) => s + d.quantite, 0);
  const label = selection
    .map(d => `${d.quantite}× ${d.denomination.label}`)
    .join(' + ');
  
  return {
    label,
    montant: cible,
    pieces,
    detail: selection,
  };
}

/**
 * Arrondit à 2 décimales
 */
function arrondir(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * Version simplifiée : retourne seulement le nombre de chaque dénominations
 */
export function renduMonnaieSimple(montant: number): Record<string, number> {
  const res = calculerRenduMonnaie(montant);
  const obj: Record<string, number> = {};
  for (const d of res.details) {
    obj[d.denomination.label] = d.quantite;
  }
  return obj;
}

/**
 * Vérifie si un montant peut être rendu exactement avec les dénominations standards
 */
export function estRendableExact(montant: number): boolean {
  // En euros, tout montant au centime près est rendable (pièce 1 cent)
  return montant >= 0 && Number.isFinite(montant);
}

/**
 * Formate le rendu pour affichage caisse (compact)
 */
export function formaterRenduCaisse(res: ResultatRendu): string {
  if (res.montantTotal === 0) return '—';
  
  const lignes = res.details
    .map(d => `${d.quantite}× ${d.denomination.label}`)
    .join(' + ');
  
  const raccourci = res.raccourcis[0];
  const racc = raccourci ? ` ⚡ ${raccourci.label}` : '';
  
  return `${lignes}${racc} = ${res.montantTotal.toFixed(2)} € (${res.nbTotalPieces} pièces/billets)`;
}