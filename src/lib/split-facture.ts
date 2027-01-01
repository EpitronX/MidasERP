/**
 * Split billing multi-payeurs — répartition %/montant fixe → factures distinctes (arrondis conservés)
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

export type PayeurSplit = {
  id: string;              // identifiant unique payeur
  nom: string;             // nom payeur
  type: 'pourcent' | 'fixe'; // répartition par pourcentage ou montant fixe
  valeur: number;          // % (0-100) ou montant en €
};

export type FactureSource = {
  numero: string;
  dateEmission: string;    // AAAA-MM-JJ
  dateEcheance: string;    // AAAA-MM-JJ
  lignes: Array<{
    id: string;
    designation: string;
    quantite: number;
    prixUnitaireHT: number;
    tauxTVA: number;
  }>;
  mentionsLegales: string[];
  clientPrincipal: { nom: string; siret?: string; adresse?: string };
};

export type FactureGeneree = {
  numero: string;          // basé sur source + suffixe payeur
  payeur: PayeurSplit;
  montantHT: number;       // part HT du payeur
  montantTVA: number;      // part TVA du payeur
  montantTTC: number;      // part TTC du payeur
  lignes: Array<{
    id: string;
    designation: string;
    quantite: number;
    prixUnitaireHT: number;
    tauxTVA: number;
    montantHT: number;
    montantTVA: number;
    montantTTC: number;
  }>;
  mentionsLegales: string[];
  client: { nom: string; siret?: string; adresse?: string };
};

export type ResultatSplit = {
  factures: FactureGeneree[];
  totalHT: number;
  totalTVA: number;
  totalTTC: number;
  ecartArrondi: number;    // différence entre somme parts et total source (centimes)
  valide: boolean;         // true si somme parts = total source ± 0.01€
  erreurs: string[];
};

const _ARRONDI_CENTIMES = 2;

/**
 * Arrondit à 2 décimales (centimes)
 */
function arrondir(valeur: number): number {
  return Math.round(valeur * 100) / 100;
}

/**
 * Calcule les montants HT/TVA/TTC d'une ligne
 */
function calculerLigne(ligne: FactureSource['lignes'][0]) {
  const montantHT = ligne.quantite * ligne.prixUnitaireHT;
  const montantTVA = montantHT * (ligne.tauxTVA / 100);
  const montantTTC = montantHT + montantTVA;
  return { montantHT: arrondir(montantHT), montantTVA: arrondir(montantTVA), montantTTC: arrondir(montantTTC) };
}

/**
 * Répartit un montant total entre payeurs selon leurs règles (% ou fixe)
 * Algorithme : 
 * 1. Applique les montants fixes
 * 2. Répartit le reste proportionnellement aux %
 * 3. Ajuste le dernier payeur pour absorber l'écart d'arrondi
 */
function repartirMontant(total: number, payeurs: PayeurSplit[]): Map<string, number> {
  const parts = new Map<string, number>();
  let restant = total;
  const payeursPourcent = payeurs.filter(p => p.type === 'pourcent');
  const payeursFixes = payeurs.filter(p => p.type === 'fixe');
  
  // 1. Montants fixes d'abord
  for (const p of payeursFixes) {
    const montant = Math.min(arrondir(p.valeur), restant);
    parts.set(p.id, montant);
    restant -= montant;
  }
  
  // 2. Pourcentages sur le reste
  const totalPourcent = payeursPourcent.reduce((sum, p) => sum + p.valeur, 0);
  if (totalPourcent > 0 && restant > 0) {
    let sommeAttribuee = 0;
    for (let i = 0; i < payeursPourcent.length; i++) {
      const p = payeursPourcent[i];
      let montant: number;
      if (i === payeursPourcent.length - 1) {
        // Dernier : prend tout le reste pour absorber l'écart
        montant = arrondir(restant - sommeAttribuee);
      } else {
        montant = arrondir(restant * (p.valeur / totalPourcent));
      }
      parts.set(p.id, montant);
      sommeAttribuee += montant;
    }
  } else if (payeursPourcent.length > 0) {
    // Pas de reste mais des % → répartir le total initial
    let sommeAttribuee = 0;
    for (let i = 0; i < payeursPourcent.length; i++) {
      const p = payeursPourcent[i];
      let montant: number;
      if (i === payeursPourcent.length - 1) {
        montant = arrondir(total - sommeAttribuee);
      } else {
        montant = arrondir(total * (p.valeur / totalPourcent));
      }
      parts.set(p.id, montant);
      sommeAttribuee += montant;
    }
  }
  
  return parts;
}

/**
 * Génère les factures splittées
 */
export function splitFacture(source: FactureSource, payeurs: PayeurSplit[]): ResultatSplit {
  const erreurs: string[] = [];
  const factures: FactureGeneree[] = [];
  
  // Validation payeurs
  if (!payeurs || payeurs.length === 0) {
    erreurs.push('Aucun payeur défini');
  }
  
  const totalPourcent = payeurs.filter(p => p.type === 'pourcent').reduce((sum, p) => sum + p.valeur, 0);
  if (totalPourcent > 100) {
    erreurs.push(`Somme pourcentages > 100% (${totalPourcent}%)`);
  }
  
  const totalFixes = payeurs.filter(p => p.type === 'fixe').reduce((sum, p) => sum + p.valeur, 0);
  
  // Calcul totaux source
  let totalHT = 0, totalTVA = 0, totalTTC = 0;
  const lignesCalculees = source.lignes.map(l => {
    const c = calculerLigne(l);
    totalHT += c.montantHT;
    totalTVA += c.montantTVA;
    totalTTC += c.montantTTC;
    return { ...l, ...c };
  });
  
  totalHT = arrondir(totalHT);
  totalTVA = arrondir(totalTVA);
  totalTTC = arrondir(totalTTC);
  
  // Vérification cohérence montants fixes
  if (totalFixes > totalTTC + 0.01) {
    erreurs.push(`Montants fixes (${totalFixes.toFixed(2)}€) > total TTC (${totalTTC.toFixed(2)}€)`);
  }
  
  if (erreurs.length > 0) {
    return { factures: [], totalHT, totalTVA, totalTTC, ecartArrondi: 0, valide: false, erreurs };
  }
  
  // Répartition HT, TVA, TTC
  const partsHT = repartirMontant(totalHT, payeurs);
  const partsTVA = repartirMontant(totalTVA, payeurs);
  const partsTTC = repartirMontant(totalTTC, payeurs);
  
  // Génération factures par payeur
  for (const payeur of payeurs) {
    const partHT = partsHT.get(payeur.id) || 0;
    const partTVA = partsTVA.get(payeur.id) || 0;
    const partTTC = partsTTC.get(payeur.id) || 0;
    
    // Répartition lignes proportionnelle à la part HT
    const ratio = totalHT > 0 ? partHT / totalHT : 0;
    const lignesPayeur = lignesCalculees.map(l => ({
      ...l,
      montantHT: arrondir(l.montantHT * ratio),
      montantTVA: arrondir(l.montantTVA * ratio),
      montantTTC: arrondir(l.montantTTC * ratio),
    }));
    
    // Ajustement dernière ligne pour coller aux parts exactes
    if (lignesPayeur.length > 0) {
      const dernier = lignesPayeur[lignesPayeur.length - 1];
      const sommeHT = lignesPayeur.reduce((s, l) => s + l.montantHT, 0);
      const sommeTVA = lignesPayeur.reduce((s, l) => s + l.montantTVA, 0);
      const sommeTTC = lignesPayeur.reduce((s, l) => s + l.montantTTC, 0);
      
      dernier.montantHT = arrondir(dernier.montantHT + (partHT - sommeHT));
      dernier.montantTVA = arrondir(dernier.montantTVA + (partTVA - sommeTVA));
      dernier.montantTTC = arrondir(dernier.montantTTC + (partTTC - sommeTTC));
    }
    
    factures.push({
      numero: `${source.numero}-${payeur.id}`,
      payeur,
      montantHT: partHT,
      montantTVA: partTVA,
      montantTTC: partTTC,
      lignes: lignesPayeur,
      mentionsLegales: [...source.mentionsLegales, `Répartition: ${payeur.nom} (${payeur.type === 'pourcent' ? payeur.valeur + '%' : payeur.valeur + '€'})`],
      client: { nom: payeur.nom, siret: source.clientPrincipal.siret, adresse: source.clientPrincipal.adresse },
    });
  }
  
  // Vérification somme = total
  const _sommeHT = factures.reduce((s, f) => s + f.montantHT, 0);
  const _sommeTVA = factures.reduce((s, f) => s + f.montantTVA, 0);
  const sommeTTC = factures.reduce((s, f) => s + f.montantTTC, 0);
  
  const ecartArrondi = arrondir(sommeTTC - totalTTC);
  const valide = Math.abs(ecartArrondi) <= 0.01;
  
  if (!valide) {
    erreurs.push(`Écart arrondi ${ecartArrondi.toFixed(2)}€ > 0.01€`);
  }
  
  return { factures, totalHT, totalTVA, totalTTC, ecartArrondi, valide, erreurs };
}

/**
 * Raccourci : true si split valide
 */
export function estSplitValide(source: FactureSource, payeurs: PayeurSplit[]): boolean {
  return splitFacture(source, payeurs).valide;
}
