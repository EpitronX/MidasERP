/**
 * Jauge seuil rentabilité live — charges engagées vs recettes → billets restants pour équilibre
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

export type ChargesEngagees = {
  fixes: number;           // location, cachets, assurances, etc.
  variablesParBillet: number; // commissions, impression, etc. par billet vendu
};

export type RecettesPrevisionnelles = {
  billetterie: {
    prixMoyenBillet: number;
    billetsVendus: number;
    capaciteTotale: number;
  };
  buvette?: {
    panierMoyenParSpectateur: number;
    tauxParticipation: number; // 0-1, ex: 0.3 = 30% des spectateurs achètent
  };
  sponsoring?: number;       // montant fixe acquis
  subventions?: number;      // montant fixe acquis
  autres?: number;           // marchandises, goodies, etc.
};

export type ResultatBreakeven = {
  pointMortBillets: number;           // billets à vendre pour couvrir charges (arrondi sup)
  billetsRestantsPourEquilibre: number; // max(0, pointMort - billetsVendus)
  margeSecurite: number;              // recettes prévisionnelles totales - charges totales
  tauxRemplissageCible: number;       // pointMort / capaciteTotale (0-1)
  rentable: boolean;                  // true si margeSecurite >= 0
  details: {
    chargesTotales: number;
    recettesTotalesPrevisionnelles: number;
    recettesBilletteriePrevisionnelles: number;
    recettesBuvettePrevisionnelles: number;
    recettesAutresPrevisionnelles: number;
    capaciteTotale: number;
  };
};

/**
 * Calcule le point mort (break-even) et la jauge de rentabilité
 * Formule : Charges fixes + (charges variables × billets) = Recettes billetterie + Recettes annexes
 * → billets = (Charges fixes - Recettes annexes) / (Prix billet - Charges variables par billet)
 */
export function calculerBreakeven(
  charges: ChargesEngagees,
  recettes: RecettesPrevisionnelles
): ResultatBreakeven {
  const { fixes, variablesParBillet } = charges;
  const { billetterie, buvette, sponsoring = 0, subventions = 0, autres = 0 } = recettes;
  const { prixMoyenBillet, billetsVendus, capaciteTotale } = billetterie;

  // Recettes annexes (hors billetterie) — acquis ou prévisionnels
  const recettesAnnexesFixes = sponsoring + subventions + autres;
  
  // Recettes buvette prévisionnelles (basées sur capacité totale × taux participation)
  const recettesBuvettePrevisionnelles = buvette
    ? capaciteTotale * buvette.tauxParticipation * buvette.panierMoyenParSpectateur
    : 0;

  // Recettes billetterie prévisionnelles (si tout vendu)
  const recettesBilletteriePrevisionnelles = capaciteTotale * prixMoyenBillet;

  // Recettes totales prévisionnelles (pleine capacité + annexes)
  const recettesTotalesPrevisionnelles = 
    recettesBilletteriePrevisionnelles + 
    recettesBuvettePrevisionnelles + 
    recettesAnnexesFixes;

  // Charges totales à pleine capacité
  const chargesTotales = fixes + variablesParBillet * capaciteTotale;

  // Point mort en nombre de billets (arrondi supérieur)
  // Si prixMoyenBillet <= variablesParBillet → impossible d'atteindre l'équilibre par la billetterie seule
  let pointMortBillets: number;
  if (prixMoyenBillet <= variablesParBillet) {
    pointMortBillets = Infinity; // Jamais rentable sur billetterie seule
  } else {
    const numerator = fixes - recettesAnnexesFixes - recettesBuvettePrevisionnelles;
    pointMortBillets = numerator <= 0 ? 0 : Math.ceil(numerator / (prixMoyenBillet - variablesParBillet));
  }

  // Billets restants pour atteindre l'équilibre
  const billetsRestantsPourEquilibre = pointMortBillets === Infinity 
    ? Infinity 
    : Math.max(0, pointMortBillets - billetsVendus);

  // Marge de sécurité (recettes prévisionnelles - charges à capacité actuelle vendue)
  const chargesActuelles = fixes + variablesParBillet * billetsVendus;
  const recettesBilletterieActuelles = billetsVendus * prixMoyenBillet;
  const recettesBuvetteActuelles = buvette
    ? billetsVendus * buvette.tauxParticipation * buvette.panierMoyenParSpectateur
    : 0;
  const recettesActuellesTotales = recettesBilletterieActuelles + recettesBuvetteActuelles + recettesAnnexesFixes;
  const margeSecurite = recettesActuellesTotales - chargesActuelles;

  // Taux de remplissage cible
  const tauxRemplissageCible = capaciteTotale > 0 && pointMortBillets !== Infinity
    ? pointMortBillets / capaciteTotale
    : pointMortBillets === Infinity ? 1 : 0;

  return {
    pointMortBillets: pointMortBillets === Infinity ? capaciteTotale + 1 : pointMortBillets, // > capacité = impossible
    billetsRestantsPourEquilibre: billetsRestantsPourEquilibre === Infinity ? capaciteTotale + 1 : billetsRestantsPourEquilibre,
    margeSecurite: Math.round(margeSecurite * 100) / 100,
    tauxRemplissageCible: Math.round(tauxRemplissageCible * 10000) / 10000, // 4 décimales
    rentable: margeSecurite >= 0,
    details: {
      chargesTotales: Math.round(chargesTotales * 100) / 100,
      recettesTotalesPrevisionnelles: Math.round(recettesTotalesPrevisionnelles * 100) / 100,
      recettesBilletteriePrevisionnelles: Math.round(recettesBilletteriePrevisionnelles * 100) / 100,
      recettesBuvettePrevisionnelles: Math.round(recettesBuvettePrevisionnelles * 100) / 100,
      recettesAutresPrevisionnelles: Math.round(recettesAnnexesFixes * 100) / 100,
      capaciteTotale,
    },
  };
}

/**
 * Formate un résultat breakeven pour affichage UI
 */
export function formaterBreakeven(res: ResultatBreakeven): string {
  const impossible = res.pointMortBillets > res.details.capaciteTotale;
  const lignes = [
    `Point mort : ${impossible ? 'IMPOSSIBLE' : res.pointMortBillets} billets`,
    `Billets restants pour équilibre : ${impossible ? 'IMPOSSIBLE' : res.billetsRestantsPourEquilibre}`,
    `Marge actuelle : ${res.margeSecurite >= 0 ? '+' : ''}${res.margeSecurite.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €`,
    `Taux remplissage cible : ${(res.tauxRemplissageCible * 100).toFixed(1)}%`,
    `Statut : ${res.rentable ? '✅ Rentable' : '⚠️ Déficitaire'}`,
  ];
  return lignes.join(' | ');
}

/**
 * Vérification rapide : l'événement est-il sur la bonne voie ?
 */
export function estSurLaBonneVoie(res: ResultatBreakeven, seuilAlertePourcent: number = 80): boolean {
  // Si taux remplissage actuel >= seuil% du taux cible → bonne voie
  // (nécessiterait billetsVendus/capaciteTotale, pas dans ResultatBreakeven)
  return res.rentable || res.tauxRemplissageCible <= (seuilAlertePourcent / 100);
}
