/**
 * Validation IBAN complète — pays, structure, clé mod-97 (complète siret-valid)
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

export type IbanValidationResultat = {
  valide: boolean;
  iban: string;                 // IBAN normalisé (sans espaces, majuscules)
  pays: string | null;          // code ISO 2 lettres
  structureValide: boolean;     // longueur et format pays respectés
  cleMod97Valide: boolean;      // checksum MOD-97-10
  erreur?: string;
  details?: {
    bban: string;               // partie après code pays + clé
    banque?: string;            // code banque (si connu)
    agence?: string;            // code agence (si connu)
    compte?: string;            // n° compte
    cleRib?: string;            // clé RIB (France)
  };
};

// Longueurs IBAN par pays (ISO 13616)
const LONGUEURS_IBAN: Record<string, number> = {
  'AL': 28, 'AD': 24, 'AT': 20, 'AZ': 28, 'BE': 16, 'BH': 22, 'BA': 20, 'BR': 29,
  'BG': 22, 'CR': 22, 'HR': 21, 'CY': 28, 'CZ': 24, 'DK': 18, 'DO': 28, 'EE': 20,
  'FO': 18, 'FI': 18, 'FR': 27, 'GE': 22, 'DE': 22, 'GI': 23, 'GR': 27, 'GL': 18,
  'GT': 28, 'HU': 28, 'IS': 26, 'IE': 22, 'IL': 23, 'IT': 27, 'JO': 30, 'KZ': 20,
  'KW': 30, 'LV': 21, 'LB': 28, 'LI': 21, 'LT': 20, 'LU': 20, 'MK': 19, 'MT': 31,
  'MR': 27, 'MU': 30, 'MC': 27, 'MD': 24, 'ME': 22, 'NL': 18, 'NO': 15, 'PK': 24,
  'PS': 29, 'PL': 28, 'PT': 25, 'QA': 29, 'RO': 24, 'SM': 27, 'SA': 24, 'RS': 22,
  'SK': 24, 'SI': 19, 'ES': 24, 'SE': 24, 'CH': 21, 'TN': 24, 'TR': 26, 'AE': 23,
  'GB': 22, 'VG': 24, 'VA': 22,
};

/**
 * Normalise un IBAN : supprime espaces, tirets, met en majuscules
 */
function normaliserIban(iban: string): string {
  return iban.replace(/[\s\-]/g, '').toUpperCase();
}

/**
 * Convertit lettres en chiffres pour MOD-97 (A=10, B=11, ..., Z=35)
 */
function lettresVersChiffres(str: string): string {
  let resultat = '';
  for (const char of str) {
    const code = char.charCodeAt(0);
    if (code >= 65 && code <= 90) { // A-Z
      resultat += (code - 55).toString(); // A=10, B=11, ...
    } else {
      resultat += char;
    }
  }
  return resultat;
}

/**
 * Calcule MOD-97 sur une chaîne numérique potentiellement très longue
 * Algorithme par blocs pour éviter débordement
 */
function mod97(chiffres: string): number {
  let reste = 0;
  for (const char of chiffres) {
    reste = (reste * 10 + parseInt(char, 10)) % 97;
  }
  return reste;
}

/**
 * Extrait détails BBAN France (si FR)
 */
function extraireDetailsFR(bban: string): IbanValidationResultat['details'] {
  // FR: 23 caractères BBAN = 5 banque + 5 agence + 11 compte + 2 clé RIB
  if (bban.length === 23) {
    return {
      bban,
      banque: bban.slice(0, 5),
      agence: bban.slice(5, 10),
      compte: bban.slice(10, 21),
      cleRib: bban.slice(21, 23),
    };
  }
  return { bban };
}

/**
 * Valide un IBAN complet
 */
export function validerIban(iban: string): IbanValidationResultat {
  const ibanNorm = normaliserIban(iban);
  
  if (!ibanNorm) {
    return { valide: false, iban: '', pays: null, structureValide: false, cleMod97Valide: false, erreur: 'IBAN vide' };
  }
  
  // Format basique : 2 lettres + 2 chiffres + alphanum
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(ibanNorm)) {
    return { valide: false, iban: ibanNorm, pays: null, structureValide: false, cleMod97Valide: false, erreur: 'Format invalide (attendu: 2 lettres pays + 2 chiffres clé + alphanum)' };
  }
  
  const pays = ibanNorm.slice(0, 2);
  const cleDonnee = ibanNorm.slice(2, 4);
  const bban = ibanNorm.slice(4);
  
  // Vérification longueur pays
  const longueurAttendue = LONGUEURS_IBAN[pays];
  const structureValide = longueurAttendue ? ibanNorm.length === longueurAttendue : true; // inconnu = on ne bloque pas
  
  if (!structureValide) {
    return { 
      valide: false, 
      iban: ibanNorm, 
      pays, 
      structureValide: false, 
      cleMod97Valide: false, 
      erreur: `Longueur invalide pour ${pays} (attendu: ${longueurAttendue}, reçu: ${ibanNorm.length})` 
    };
  }
  
  // MOD-97-10 : déplace 4 premiers caractères à la fin, convertit lettres, modulo 97 = 1
  const rearrange = bban + pays + cleDonnee;
  const numerique = lettresVersChiffres(rearrange);
  const reste = mod97(numerique);
  const cleMod97Valide = reste === 1;
  
  const valide = structureValide && cleMod97Valide;
  
  let details: IbanValidationResultat['details'] = { bban };
  if (pays === 'FR') {
    details = extraireDetailsFR(bban);
  }
  
  return {
    valide,
    iban: ibanNorm,
    pays,
    structureValide,
    cleMod97Valide,
    erreur: valide ? undefined : (cleMod97Valide ? undefined : 'Clé de contrôle MOD-97 invalide'),
    details,
  };
}

/**
 * Vérification rapide booléenne
 */
export function estIbanValide(iban: string): boolean {
  return validerIban(iban).valide;
}

/**
 * Génère un IBAN FR fictif valide (pour tests)
 * Structure FR: FR + 2 chiffres clé + 23 chars BBAN (5 banque + 5 agence + 11 compte + 2 clé RIB)
 */
export function genererIbanFRFactice(banque: string = '30003', agence: string = '03621', compte: string = '00000245678'): string {
  // Calcule clé RIB (mod 97 spécifique France)
  const bbanSansCle = banque + agence + compte.padStart(11, '0');
  const cleRib = (97 - mod97(lettresVersChiffres(bbanSansCle + '1527')) % 97).toString().padStart(2, '0'); // FR=1527
  const bban = bbanSansCle + cleRib;
  
  // Calcule clé IBAN
  const rearrange = bban + '152700'; // FR00
  const cleIban = (98 - mod97(lettresVersChiffres(rearrange))).toString().padStart(2, '0');
  
  return `FR${cleIban}${bban}`;
}

/**
 * Formate IBAN pour affichage (groupes de 4)
 */
export function formaterIbanAffichage(iban: string): string {
  const norm = normaliserIban(iban);
  return norm.match(/.{1,4}/g)?.join(' ') || norm;
}
