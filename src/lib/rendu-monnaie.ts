/**
 * Rendu monnaie caisse — détail billets/pièces à rendre (raccourcis 10/20/50€)
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

// Dénominations euros (billets + pièces) ordre décroissant
export const DENOMINATIONS_EUR = [
  { valeur: 500, type: "billet", label: "500 €" },
  { valeur: 200, type: "billet", label: "200 €" },
  { valeur: 100, type: "billet", label: "100 €" },
  { valeur: 50, type: "billet", label: "50 €" },
  { valeur: 20, type: "billet", label: "20 €" },
  { valeur: 10, type: "billet", label: "10 €" },
  { valeur: 5, type: "billet", label: "5 €" },
  { valeur: 2, type: "piece", label: "2 €" },
  { valeur: 1, type: "piece", label: "1 €" },
  { valeur: 0.5, type: "piece", label: "0,50 €" },
  { valeur: 0.2, type: "piece", label: "0,20 €" },
  { valeur: 0.1, type: "piece", label: "0,10 €" },
  { valeur: 0.05, type: "piece", label: "0,05 €" },
  { valeur: 0.02, type: "piece", label: "0,02 €" },
  { valeur: 0.01, type: "piece", label: "0,01 €" },
] as const;

export type Denomination = (typeof DENOMINATIONS_EUR)[number];

export type DetailRendu = {
  denomination: Denomination;
  quantite: number;
  montant: number; // quantite * valeur
};

export type ResultatRendu = {
  montantTotal: number; // montant à rendre
  details: DetailRendu[]; // seulement quantite > 0
  nbTotalPieces: number; // somme quantités
  raccourcis: RaccourciRendu[]; // combinaisons pratiques (10/20/50€)
};

export type RaccourciRendu = {
  label: string; // ex: "1× 20€ + 1× 10€"
  montant: number; // 30
  pieces: number; // 2
  detail: DetailRendu[];
};

const RACCOURCIS_CIBLES = [10, 20, 50, 100]; // montants cibles pour raccourcis

/**
 * Convertit un montant en euros vers des centimes entiers.
 * Utilise Math.round pour absorber les erreurs de représentation flottante.
 */
function eurosVersCents(montant: number): number {
  return Math.round(montant * 100);
}

// Valeurs en centimes (entiers) — évite toute erreur flottante
// Ordre décroissant : 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1
const DENOMINATIONS_CENTS: ReadonlyArray<{ denom: Denomination; cents: number }> =
  DENOMINATIONS_EUR.map((denom) => ({
    denom,
    cents: eurosVersCents(denom.valeur),
  }));

/**
 * Calcule le rendu monnaie optimal (algorithme glouton - optimal pour système canonique EUR)
 * Travail entièrement en centimes (entiers) pour éviter les erreurs flottantes.
 */
export function calculerRenduMonnaie(montant: number): ResultatRendu {
  if (!Number.isFinite(montant) || montant <= 0) {
    return { montantTotal: 0, details: [], nbTotalPieces: 0, raccourcis: [] };
  }

  // Conversion en centimes entiers (source de vérité pour le calcul)
  let restantCentimes = eurosVersCents(montant);
  if (restantCentimes <= 0) {
    return { montantTotal: 0, details: [], nbTotalPieces: 0, raccourcis: [] };
  }

  const details: DetailRendu[] = [];

  // Parcourt TOUTES les dénominations, de la plus grande à la plus petite.
  for (const { denom, cents } of DENOMINATIONS_CENTS) {
    if (restantCentimes <= 0) {
      break;
    }
    if (cents <= 0) {
      continue;
    }

    const quantite = Math.floor(restantCentimes / cents);
    if (quantite > 0) {
      // Soustraction entière uniquement (pas de float)
      restantCentimes -= quantite * cents;
      details.push({
        denomination: denom,
        quantite,
        montant: arrondir(quantite * denom.valeur),
      });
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
    const composition = composerMontant(cible, details);
    if (composition) {
      raccourcis.push(composition);
    }
  }

  return raccourcis;
}

/**
 * Essaie de composer un montant cible à partir du détail du rendu.
 * Travail en centimes (entiers). Retourne la combinaison gloutonne.
 */
function composerMontant(cibleEuros: number, details: DetailRendu[]): RaccourciRendu | null {
  const dispo = details
    .filter((d) => d.quantite > 0)
    .map((d) => ({
      denomination: d.denomination,
      quantite: d.quantite,
      montant: d.montant,
      cents: eurosVersCents(d.denomination.valeur),
    }))
    .sort((a, b) => b.cents - a.cents);

  if (dispo.length === 0) return null;

  let restantCentimes = eurosVersCents(cibleEuros);
  if (restantCentimes <= 0) return null;

  const selection: DetailRendu[] = [];

  for (const d of dispo) {
    if (restantCentimes <= 0) break;
    if (d.cents <= 0) continue;

    const maxPossible = Math.min(d.quantite, Math.floor(restantCentimes / d.cents));
    if (maxPossible > 0) {
      selection.push({
        denomination: d.denomination,
        quantite: maxPossible,
        montant: arrondir(maxPossible * d.denomination.valeur),
      });
      restantCentimes -= maxPossible * d.cents;
    }
  }

  if (restantCentimes !== 0) return null; // impossible de composer exactement

  const pieces = selection.reduce((s, d) => s + d.quantite, 0);
  const label = selection.map((d) => `${d.quantite}× ${d.denomination.label}`).join(" + ");

  return {
    label,
    montant: cibleEuros,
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
 * Version simplifiée : retourne seulement le nombre de chaque dénomination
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
  return Number.isFinite(montant) && montant >= 0;
}

/**
 * Formate le rendu pour affichage caisse (compact)
 */
export function formaterRenduCaisse(res: ResultatRendu): string {
  if (res.montantTotal === 0) return "—";

  const lignes = res.details.map((d) => `${d.quantite}× ${d.denomination.label}`).join(" + ");

  const raccourci = res.raccourcis[0];
  const racc = raccourci ? ` — ${raccourci.label}` : "";

  return `${lignes}${racc} = ${formaterMontantFr(res.montantTotal)} (${res.nbTotalPieces} pièces/billets)`;
}

function formaterMontantFr(montant: number): string {
  return `${montant.toFixed(2).replace(".", ",")} €`;
}
