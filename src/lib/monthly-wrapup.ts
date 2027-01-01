/**
 * Récapitulatif mensuel (Monthly Wrap-Up) — agrégation 4 cartes
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

export type EvenementMensuel = {
  id: string;
  titre: string;
  dateDebut: string;      // AAAA-MM-JJ
  dateFin: string;        // AAAA-MM-JJ
  billetsVendus: number;
  capacite: number;
  recettesBilletterie: number;
  recettesBuvette: number;
};

export type EcheanceMensuelle = {
  id: string;
  libelle: string;
  date: string;           // AAAA-MM-JJ
  montant: number;
  type: 'paiement' | 'encaissement' | 'declare' | 'autre';
};

export type TresorerieMensuelle = {
  mois: string;           // AAAA-MM
  soldeDebut: number;
  soldeFin: number;
  totalEncaissements: number;
  totalDecaissements: number;
};

export type CarteEvolutionTresorerie = {
  titre: string;
  soldeDebut: number;
  soldeFin: number;
  variation: number;      // soldeFin - soldeDebut
  variationPourcent: number;
  tendance: 'hausse' | 'baisse' | 'stable';
  sparkline: number[];    // points quotidiens pour mini-graphique
};

export type CarteMeilleurEvenement = {
  titre: string;
  evenementId: string | null;
  evenementTitre: string | null;
  tauxRemplissage: number;     // 0-1
  recettesTotales: number;
  billetsVendus: number;
};

export type CarteTauxRemplissage = {
  titre: string;
  tauxMoyen: number;           // 0-1
  tauxMedian: number;          // 0-1
  evenementsComplets: number;  // taux = 1
  evenementsVides: number;     // taux = 0
  totalEvenements: number;
};

export type CarteProchaineEcheance = {
  titre: string;
  echeanceId: string | null;
  libelle: string | null;
  date: string | null;         // AAAA-MM-JJ
  montant: number | null;
  joursRestants: number | null;
  type: EcheanceMensuelle['type'] | null;
  urgence: 'immediate' | 'proche' | 'lointaine' | 'aucune';
};

export type MonthlyWrapUp = {
  mois: string;               // AAAA-MM
  carteTresorerie: CarteEvolutionTresorerie;
  carteMeilleurEvent: CarteMeilleurEvenement;
  carteTauxRemplissage: CarteTauxRemplissage;
  carteProchaineEcheance: CarteProchaineEcheance;
  genereLe: string;           // ISO timestamp
};

/**
 * Calcule le taux de remplissage d'un événement
 */
function calculerTauxRemplissage(ev: EvenementMensuel): number {
  if (ev.capacite <= 0) return 0;
  return Math.min(1, ev.billetsVendus / ev.capacite);
}

/**
 * Génère une sparkline simple (7 points) à partir des soldes quotidiens
 * Approximation linéaire entre début et fin
 */
function genererSparkline(soldeDebut: number, soldeFin: number, jours: number = 7): number[] {
  const points: number[] = [];
  for (let i = 0; i < jours; i++) {
    const ratio = i / (jours - 1);
    points.push(Math.round(soldeDebut + (soldeFin - soldeDebut) * ratio));
  }
  return points;
}

/**
 * Génère le Monthly Wrap-Up complet
 */
export function genererMonthlyWrapUp(
  mois: string,                    // AAAA-MM
  tresorerie: TresorerieMensuelle,
  evenements: EvenementMensuel[],
  echeances: EcheanceMensuelle[],
  now: Date = new Date()
): MonthlyWrapUp {
  // 1. Carte trésorerie
  const variation = tresorerie.soldeFin - tresorerie.soldeDebut;
  const variationPourcent = tresorerie.soldeDebut !== 0 
    ? (variation / Math.abs(tresorerie.soldeDebut)) * 100 
    : 0;
  const tendance: CarteEvolutionTresorerie['tendance'] = 
    variation > 100 ? 'hausse' : variation < -100 ? 'baisse' : 'stable';
  
  const carteTresorerie: CarteEvolutionTresorerie = {
    titre: 'Évolution trésorerie',
    soldeDebut: tresorerie.soldeDebut,
    soldeFin: tresorerie.soldeFin,
    variation: Math.round(variation * 100) / 100,
    variationPourcent: Math.round(variationPourcent * 100) / 100,
    tendance,
    sparkline: genererSparkline(tresorerie.soldeDebut, tresorerie.soldeFin),
  };

  // 2. Carte meilleur événement
  let meilleurEvent: CarteMeilleurEvenement = {
    titre: 'Meilleur événement',
    evenementId: null,
    evenementTitre: null,
    tauxRemplissage: 0,
    recettesTotales: 0,
    billetsVendus: 0,
  };
  
  if (evenements.length > 0) {
    const evTriés = [...evenements].sort((a, b) => 
      (b.recettesBilletterie + b.recettesBuvette) - (a.recettesBilletterie + a.recettesBuvette)
    );
    const meilleur = evTriés[0];
    const taux = calculerTauxRemplissage(meilleur);
    
    meilleurEvent = {
      titre: 'Meilleur événement',
      evenementId: meilleur.id,
      evenementTitre: meilleur.titre,
      tauxRemplissage: Math.round(taux * 10000) / 10000,
      recettesTotales: Math.round((meilleur.recettesBilletterie + meilleur.recettesBuvette) * 100) / 100,
      billetsVendus: meilleur.billetsVendus,
    };
  }

  // 3. Carte taux remplissage global
  let carteTauxRemplissage: CarteTauxRemplissage = {
    titre: 'Taux remplissage global',
    tauxMoyen: 0,
    tauxMedian: 0,
    evenementsComplets: 0,
    evenementsVides: 0,
    totalEvenements: evenements.length,
  };
  
  if (evenements.length > 0) {
    const taux = evenements.map(calculerTauxRemplissage).sort((a, b) => a - b);
    const somme = taux.reduce((s, t) => s + t, 0);
    const median = taux.length % 2 === 0
      ? (taux[taux.length / 2 - 1] + taux[taux.length / 2]) / 2
      : taux[Math.floor(taux.length / 2)];
    
    carteTauxRemplissage = {
      titre: 'Taux remplissage global',
      tauxMoyen: Math.round((somme / taux.length) * 10000) / 10000,
      tauxMedian: Math.round(median * 10000) / 10000,
      evenementsComplets: taux.filter(t => t >= 1).length,
      evenementsVides: taux.filter(t => t === 0).length,
      totalEvenements: evenements.length,
    };
  }

  // 4. Carte prochaine échéance
  const aujourdhui = new Date(now);
  aujourdhui.setHours(0, 0, 0, 0);
  
  const echeancesFutures = echeances
    .filter(e => {
      const d = new Date(e.date + 'T00:00:00');
      return d >= aujourdhui;
    })
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  
  let carteProchaineEcheance: CarteProchaineEcheance = {
    titre: 'Prochaine échéance',
    echeanceId: null,
    libelle: null,
    date: null,
    montant: null,
    joursRestants: null,
    type: null,
    urgence: 'aucune',
  };
  
  if (echeancesFutures.length > 0) {
    const proch = echeancesFutures[0];
    const dateEch = new Date(proch.date + 'T00:00:00');
    const diffJours = Math.ceil((dateEch.getTime() - aujourdhui.getTime()) / 86400000);
    
    let urgence: CarteProchaineEcheance['urgence'] = 'lointaine';
    if (diffJours <= 0) urgence = 'immediate';
    else if (diffJours <= 7) urgence = 'proche';
    
    carteProchaineEcheance = {
      titre: 'Prochaine échéance',
      echeanceId: proch.id,
      libelle: proch.libelle,
      date: proch.date,
      montant: proch.montant,
      joursRestants: diffJours,
      type: proch.type,
      urgence,
    };
  }

  return {
    mois,
    carteTresorerie,
    carteMeilleurEvent: meilleurEvent,
    carteTauxRemplissage,
    carteProchaineEcheance,
    genereLe: now.toISOString(),
  };
}

export type CartesWrapUpFusionnees =
  Omit<CarteEvolutionTresorerie, 'titre'> &
  Omit<CarteMeilleurEvenement, 'titre'> &
  Omit<CarteTauxRemplissage, 'titre'> &
  Omit<CarteProchaineEcheance, 'titre'> & {
    titre: string;
  };

/**
 * Version simplifiée : retourne juste les 4 cartes fusionnées
 */
export function getCartesWrapUp(
  mois: string,
  tresorerie: TresorerieMensuelle,
  evenements: EvenementMensuel[],
  echeances: EcheanceMensuelle[],
  now: Date = new Date()
): CartesWrapUpFusionnees {
  const wrap = genererMonthlyWrapUp(mois, tresorerie, evenements, echeances, now);
  return {
    ...wrap.carteTresorerie,
    ...wrap.carteMeilleurEvent,
    ...wrap.carteTauxRemplissage,
    ...wrap.carteProchaineEcheance,
  };
}
