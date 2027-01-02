/**
 * Imputation comptable auto — heuristique mots-clés libellé/fournisseur → catégorie/TVA
 * Helper PUR — mapping déterministe, pré-remplissage futures écritures
 */

export type CategorieComptable = {
  code: string;           // ex: "6061", "6226", "6135"
  libelle: string;        // ex: "Achats marchandises", "Honoraires", "Locations"
  compteTiers?: string;   // ex: "401" fournisseurs, "411" clients
  tvaDeductible: boolean; // true si TVA déductible
  tauxTVA: number;        // 0, 2.1, 5.5, 10, 20
  motsCles: string[];     // mots-clés déclencheurs (minuscules)
  fournisseursConnus?: string[]; // noms fournisseurs types (minuscules)
};

export type SuggestionImputation = {
  categorie: CategorieComptable;
  score: number;          // 0-1, confiance
  matchedMotsCles: string[];
  matchedFournisseur?: string;
};

export type ImputationResultat = {
  suggestions: SuggestionImputation[]; // triées par score desc
  meilleure: SuggestionImputation | null;
  confiance: 'faible' | 'moyenne' | 'forte';
};

/**
 * Catalogue catégories comptables (PCG simplifié - extensible)
 */
const CATEGORIES_PCG: CategorieComptable[] = [
  // Achats / Charges externes
  { code: '6061', libelle: 'Achats marchandises', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['achat', 'merchandise', 'stock', 'revendeur', 'grossiste', 'fournisseur'], fournisseursConnus: ['metro', 'promocash', 'brake', 'transgourmet'] },
  { code: '6063', libelle: 'Achats matières premières', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['matiere', 'premiere', 'brute', 'composant'], fournisseursConnus: [] },
  { code: '607', libelle: 'Achats fournitures', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['fourniture', 'bureau', 'papeterie', 'consommable', 'petit materiel'], fournisseursConnus: ['manutan', 'burotic', 'office depot', 'amazon business'] },
  
  // Services extérieurs
  { code: '6226', libelle: 'Honoraires', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['honoraire', 'expertise', 'conseil', 'avocat', 'expert-comptable', 'commissaire aux comptes', 'juridique'], fournisseursConnus: [] },
  { code: '6227', libelle: 'Rémunérations intermédiaires', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['commission', 'courtage', 'intermediaire', 'apporteur'], fournisseursConnus: [] },
  { code: '623', libelle: 'Publicité, publications', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['publicite', 'pub', 'marketing', 'communication', 'annonce', 'referencement', 'google ads', 'facebook ads'], fournisseursConnus: ['google', 'meta', 'facebook', 'criteo'] },
  { code: '624', libelle: 'Transports', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['transport', 'livraison', 'fret', 'colis', 'chronopost', 'ups', 'dhl', 'fedex', 'la poste', 'mondial relay'], fournisseursConnus: ['chronopost', 'ups', 'dhl', 'fedex', 'la poste', 'mondial relay'] },
  { code: '625', libelle: 'Déplacements, missions', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['deplacement', 'mission', 'hotel', 'restaurant', 'repas', 'taxi', 'uber', 'sncf', 'avion', 'kilometrique'], fournisseursConnus: ['sncf', 'air france', 'booking', 'uber', 'bolt'] },
  { code: '626', libelle: 'Frais postaux, télécom', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['poste', 'timbre', 'telecom', 'telephone', 'internet', 'forfait', 'mobile', 'fax'], fournisseursConnus: ['orange', 'sfr', 'bouygues', 'free', 'la poste'] },
  { code: '627', libelle: 'Services bancaires', compteTiers: '401', tvaDeductible: false, tauxTVA: 0, motsCles: ['frais bancaire', 'commission bancaire', 'carte bancaire', 'terminal', 'tpe', 'virement', 'prelevement'], fournisseursConnus: ['stripe', 'paypal', 'mollie', 'adyen', 'ingenico', 'verifone'] },
  { code: '628', libelle: 'Divers', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['divers', 'autre', 'cotisation', 'abonnement', 'logiciel', 'saas', 'licence'], fournisseursConnus: ['microsoft', 'google workspace', 'slack', 'notion', 'github', 'gitlab'] },
  
  // Locations / Immobilier
  { code: '6135', libelle: 'Locations immobilières', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['loyer', 'location', 'bail', 'immobilier', 'bureau', 'local', 'entrepot', 'charges locatives'], fournisseursConnus: [] },
  { code: '612', libelle: 'Locations mobilières', compteTiers: '401', tvaDeductible: true, tauxTVA: 20, motsCles: ['location materiel', 'location voiture', 'leasing', 'credit-bail', 'photocopieur', 'imprimante'], fournisseursConnus: ['aldi', 'ldr', 'grenke', 'cgl'] },
  
  // Assurances
  { code: '616', libelle: 'Primes d\'assurances', compteTiers: '401', tvaDeductible: false, tauxTVA: 0, motsCles: ['assurance', 'prime', 'rc', 'responsabilite', 'multirisque', 'flotte', 'prevoyance'], fournisseursConnus: ['axa', 'allianz', 'maif', 'matmut', 'groupama', 'macif', 'generali'] },
  
  // Personnel
  { code: '641', libelle: 'Rémunérations personnel', compteTiers: '421', tvaDeductible: false, tauxTVA: 0, motsCles: ['salaire', 'remuneration', 'brut', 'net', 'prime', 'heures sup', 'indemnite'], fournisseursConnus: [] },
  { code: '645', libelle: 'Charges sociales', compteTiers: '431', tvaDeductible: false, tauxTVA: 0, motsCles: ['urssaf', 'securite sociale', 'retraite', 'chomage', 'formation', 'cotisation', 'maladie', 'maternite'], fournisseursConnus: ['urssaf', 'cpam', 'carsat', 'agirc-arrco'] },
  
  // Impôts / Taxes
  { code: '631', libelle: 'Impôts, taxes', compteTiers: '447', tvaDeductible: false, tauxTVA: 0, motsCles: ['taxe', 'impot', 'cf', 'cfe', 'cvae', 'tva', 'is', 'taxe apprentissage', 'fonciere'], fournisseursConnus: ['tresor public', 'dgfip'] },
  
  // Produits financiers
  { code: '66', libelle: 'Charges financières', compteTiers: '401', tvaDeductible: false, tauxTVA: 0, motsCles: ['interet', 'agios', 'frais dossier', 'frais garantie', 'commission engagement'], fournisseursConnus: [] },
];

/**
 * Normalise une chaîne pour matching (minuscules, trim, accents)
 */
function normaliser(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // supprime accents
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ');
}

/**
 * Calcule le score de correspondance pour une catégorie
 */
function calculerScore(cat: CategorieComptable, libelleNormalise: string, fournisseurNormalise?: string): { score: number; matchedMotsCles: string[]; matchedFournisseur?: string } {
  let score = 0;
  const matchedMotsCles: string[] = [];
  let matchedFournisseur: string | undefined;
  
  // Matching mots-clés dans le libellé
  for (const motCle of cat.motsCles) {
    const motNorm = normaliser(motCle);
    if (libelleNormalise.includes(motNorm)) {
      score += 1;
      matchedMotsCles.push(motCle);
    }
  }
  
  // Bonus fournisseur connu
  if (fournisseurNormalise && cat.fournisseursConnus && cat.fournisseursConnus.length > 0) {
    for (const four of cat.fournisseursConnus) {
      const fourNorm = normaliser(four);
      if (fournisseurNormalise.includes(fourNorm) || fourNorm.includes(fournisseurNormalise)) {
        score += 2; // poids plus fort
        matchedFournisseur = four;
        break;
      }
    }
  }
  
  // Normalisation score (max théorique ~ motsCles.length + 2)
  const maxPossible = cat.motsCles.length + 2;
  const scoreNormalise = maxPossible > 0 ? Math.min(1, score / maxPossible) : 0;
  
  return { score: scoreNormalise, matchedMotsCles, matchedFournisseur };
}

/**
 * Suggère l'imputation comptable à partir d'un libellé et fournisseur optionnel
 */
export function suggererImputation(libelle: string, fournisseur?: string): ImputationResultat {
  const libelleNorm = normaliser(libelle);
  const fournisseurNorm = fournisseur ? normaliser(fournisseur) : undefined;
  
  const suggestions: SuggestionImputation[] = [];
  
  for (const cat of CATEGORIES_PCG) {
    const { score, matchedMotsCles, matchedFournisseur } = calculerScore(cat, libelleNorm, fournisseurNorm);
    if (score > 0) {
      suggestions.push({
        categorie: cat,
        score,
        matchedMotsCles,
        matchedFournisseur,
      });
    }
  }
  
  // Tri par score décroissant
  suggestions.sort((a, b) => b.score - a.score);
  
  const meilleure = suggestions[0] || null;
  let confiance: 'faible' | 'moyenne' | 'forte' = 'faible';
  if (meilleure) {
    if (meilleure.score >= 0.7) confiance = 'forte';
    else if (meilleure.score >= 0.4) confiance = 'moyenne';
  }
  
  return { suggestions, meilleure, confiance };
}

/**
 * Raccourci : retourne la meilleure suggestion ou null
 */
export function getMeilleureImputation(libelle: string, fournisseur?: string): SuggestionImputation | null {
  return suggererImputation(libelle, fournisseur).meilleure;
}

/**
 * Ajoute une catégorie personnalisée (pour extension métier)
 */
export function ajouterCategorie(categorie: CategorieComptable): void {
  // Vérifie pas de doublon code
  const idx = CATEGORIES_PCG.findIndex(c => c.code === categorie.code);
  if (idx >= 0) {
    CATEGORIES_PCG[idx] = categorie;
  } else {
    CATEGORIES_PCG.push(categorie);
  }
  // Ré-ordonne par code
  CATEGORIES_PCG.sort((a, b) => a.code.localeCompare(b.code));
}

/**
 * Retourne toutes les catégories (pour UI sélection manuelle)
 */
export function listerCategories(): CategorieComptable[] {
  return [...CATEGORIES_PCG];
}
