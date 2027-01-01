/**
 * Cashflow runway — solde brut − provisions (URSSAF/TVA/subventions fléchées) → jours/mois de charges fixes couvertes
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

export type Provision = {
  libelle: string;
  montant: number;        // positif = sortie future, négatif = rentrée future
  datePrevue: string;     // AAAA-MM-JJ
  certitude: 'ferme' | 'estimee' | 'hypotheque'; // poids dans le calcul
};

export type ChargeFixeMensuelle = {
  libelle: string;
  montantMensuel: number;
  categorie: 'loyer' | 'salaires' | 'assurances' | 'abonnements' | 'autres';
};

export type CashflowRunwayResultat = {
  soldeBrut: number;                    // trésorerie actuelle
  provisionsTotales: number;            // somme provisions (sorties - rentrées)
  tresorerieNette: number;              // soldeBrut - provisionsTotales
  chargesFixesMensuelles: number;       // total charges fixes/mois
  joursCouverts: number;                // tresorerieNette / (chargesFixesMensuelles / 30)
  moisCouverts: number;                 // tresorerieNette / chargesFixesMensuelles
  alerte: 'saine' | 'vigilance' | 'critique'; // seuils
  detailProvisions: Array<Provision & { impact: number }>;
  detailCharges: ChargeFixeMensuelle[];
};

const SEUIL_VIGILANCE_JOURS = 60;   // < 2 mois
const SEUIL_CRITIQUE_JOURS = 30;    // < 1 mois

/**
 * Calcule le cashflow runway
 */
export function calculerCashflowRunway(
  soldeBrut: number,
  provisions: Provision[],
  chargesFixes: ChargeFixeMensuelle[]
): CashflowRunwayResultat {
  // Provisions : sorties positives, rentrées négatives
  const provisionsTotales = provisions.reduce((sum, p) => sum + p.montant, 0);
  const tresorerieNette = soldeBrut - provisionsTotales;
  
  const chargesFixesMensuelles = chargesFixes.reduce((sum, c) => sum + c.montantMensuel, 0);
  
  let joursCouverts = 0;
  let moisCouverts = 0;
  
  if (chargesFixesMensuelles > 0) {
    moisCouverts = tresorerieNette / chargesFixesMensuelles;
    joursCouverts = Math.max(0, Math.round(moisCouverts * 30));
  } else if (tresorerieNette >= 0) {
    joursCouverts = Infinity;
    moisCouverts = Infinity;
  }
  
  // Alerte
  let alerte: CashflowRunwayResultat['alerte'] = 'saine';
  if (joursCouverts < SEUIL_CRITIQUE_JOURS) alerte = 'critique';
  else if (joursCouverts < SEUIL_VIGILANCE_JOURS) alerte = 'vigilance';
  
  // Détail provisions avec impact sur trésorerie nette
  const detailProvisions = provisions.map(p => ({
    ...p,
    impact: -p.montant, // positif = améliore trésorerie, négatif = dégrade
  }));
  
  return {
    soldeBrut,
    provisionsTotales,
    tresorerieNette: Math.round(tresorerieNette * 100) / 100,
    chargesFixesMensuelles: Math.round(chargesFixesMensuelles * 100) / 100,
    joursCouverts: joursCouverts === Infinity ? 9999 : joursCouverts,
    moisCouverts: Math.round(moisCouverts * 100) / 100,
    alerte,
    detailProvisions,
    detailCharges: chargesFixes,
  };
}

/**
 * Version simplifiée : retourne seulement les indicateurs clés
 */
export function getRunwayIndicateurs(
  soldeBrut: number,
  provisions: Provision[],
  chargesFixesMensuelles: number
): { jours: number; mois: number; alerte: CashflowRunwayResultat['alerte']; tresorerieNette: number } {
  const provisionsTotales = provisions.reduce((sum, p) => sum + p.montant, 0);
  const tresorerieNette = soldeBrut - provisionsTotales;
  
  let jours = 0, mois = 0;
  if (chargesFixesMensuelles > 0) {
    mois = tresorerieNette / chargesFixesMensuelles;
    jours = Math.max(0, Math.round(mois * 30));
  } else if (tresorerieNette >= 0) {
    jours = 9999;
    mois = 9999;
  }
  
  let alerte: CashflowRunwayResultat['alerte'] = 'saine';
  if (jours < SEUIL_CRITIQUE_JOURS) alerte = 'critique';
  else if (jours < SEUIL_VIGILANCE_JOURS) alerte = 'vigilance';
  
  return { jours, mois: Math.round(mois * 100) / 100, alerte, tresorerieNette: Math.round(tresorerieNette * 100) / 100 };
}

/**
 * Formate pour affichage dashboard
 */
export function formaterRunway(res: CashflowRunwayResultat): string {
  const icone = res.alerte === 'critique' ? '🔴' : res.alerte === 'vigilance' ? '🟠' : '🟢';
  const jours = res.joursCouverts >= 9999 ? '∞' : res.joursCouverts.toString();
  const mois = res.moisCouverts >= 9999 ? '∞' : res.moisCouverts.toFixed(1);
  
  return `${icone} Runway: ${jours} jours (${mois} mois) | Trésorerie nette: ${res.tresorerieNette.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} € | Charges fixes/mois: ${res.chargesFixesMensuelles.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €`;
}

/**
 * Projections scénarios (optimiste / réaliste / pessimiste)
 */
export function projeterScenarios(
  base: CashflowRunwayResultat,
  variations: { optimiste: number; pessimiste: number } = { optimiste: 0.1, pessimiste: -0.2 }
): { optimiste: CashflowRunwayResultat; realiste: CashflowRunwayResultat; pessimiste: CashflowRunwayResultat } {
  const chargerAvecVariation = (variation: number): ChargeFixeMensuelle[] => 
    base.detailCharges.map(c => ({ ...c, montantMensuel: Math.round(c.montantMensuel * (1 + variation) * 100) / 100 }));
  
  const provisionsAvecVariation = (variation: number): Provision[] =>
    base.detailProvisions.map(p => ({ ...p, montant: Math.round(p.montant * (1 + variation) * 100) / 100 }));
  
  return {
    optimiste: calculerCashflowRunway(base.soldeBrut, provisionsAvecVariation(variations.optimiste), chargerAvecVariation(-0.05)),
    realiste: base,
    pessimiste: calculerCashflowRunway(base.soldeBrut, provisionsAvecVariation(variations.pessimiste), chargerAvecVariation(0.1)),
  };
}
