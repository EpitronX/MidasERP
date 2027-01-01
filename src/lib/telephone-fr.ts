/**
 * Normalisation et validation téléphone France (+33 / 0)
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

const LONGUEUR_AVEC_INDICATIF = 10; // 0 + 9 chiffres
const LONGUEUR_E164 = 12; // +33 + 9 chiffres = 12

const REGEX_CHIFFRES_SEULEMENT = /^\d+$/;

type TelephoneNormalise = {
  valide: boolean;
  e164: string | null;        // +33XXXXXXXXX
  national: string | null;    // 0X XX XX XX XX
  international: string | null; // +33 X XX XX XX XX
  brut: string;               // chiffres seulement
  erreur?: string;
};

/**
 * Nettoie une chaîne : ne garde que les chiffres et le + initial
 */
function nettoyerTelephone(entree: string): string {
  if (!entree || typeof entree !== 'string') return '';
  const trimmed = entree.trim();
  if (!trimmed) return '';
  // Garde + au début puis seulement chiffres
  const premierPlus = trimmed.startsWith('+') ? '+' : '';
  const chiffres = trimmed.replace(/[^\d]/g, '');
  return premierPlus + chiffres;
}

/**
 * Détecte si le numéro est déjà en format E.164 FR (+33...)
 */
function estDejaE164FR(propre: string): boolean {
  return propre.startsWith('+33') && propre.length === LONGUEUR_E164 && REGEX_CHIFFRES_SEULEMENT.test(propre.slice(1));
}

/**
 * Détecte si le numéro est en format national FR (0...)
 */
function estFormatNationalFR(propre: string): boolean {
  return propre.startsWith('0') && propre.length === LONGUEUR_AVEC_INDICATIF && REGEX_CHIFFRES_SEULEMENT.test(propre);
}

/**
 * Convertit format national (0X...) vers E.164 (+33X...)
 */
function nationalVersE164(national: string): string {
  return '+33' + national.slice(1);
}

/**
 * Convertit E.164 (+33X...) vers format national (0X...)
 */
function e164VersNational(e164: string): string {
  return '0' + e164.slice(3);
}

/**
 * Formate en lisible national : 0X XX XX XX XX
 */
function formaterNational(e164: string): string {
  const nat = e164VersNational(e164);
  return nat.replace(/(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4 $5');
}

/**
 * Formate en lisible international : +33 X XX XX XX XX
 */
function formaterInternational(e164: string): string {
  const sansIndicatif = e164.slice(3);
  return '+33 ' + sansIndicatif.replace(/(\d{1})(\d{2})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4 $5');
}

/**
 * Valide qu'un numéro E.164 FR est bien un mobile ou fixe français valide
 * Mobiles : +33 6/7 XX XX XX XX
 * Fixes géographiques : +33 1-5 XX XX XX XX
 * 08 (numéros spéciaux) et 09 (VoIP/non géographique) rejetés
 */
function validerTypeFR(e164: string): { valide: boolean; type: 'mobile' | 'fixe' | 'inconnu'; erreur?: string } {
  if (!estDejaE164FR(e164)) return { valide: false, type: 'inconnu', erreur: 'Format E.164 FR invalide' };
  const premierChiffre = e164[3]; // chiffre après +33
  if (premierChiffre === '6' || premierChiffre === '7') return { valide: true, type: 'mobile' };
  if (['1', '2', '3', '4', '5'].includes(premierChiffre)) return { valide: true, type: 'fixe' };
  return { valide: false, type: 'inconnu', erreur: `Indicatif régional invalide: ${premierChiffre}` };
}

/**
 * API principale : normalise et valide un téléphone France
 * Accepte : "06 12 34 56 78", "+33 6 12 34 56 78", "0612345678", "+33612345678", "33612345678"
 * Rejette : numéros trop courts/longs, indicatifs invalides, non-numérique
 */
export function normaliserTelephoneFR(entree: string): TelephoneNormalise {
  const propre = nettoyerTelephone(entree);
  
  if (!propre) {
    return { valide: false, e164: null, national: null, international: null, brut: '', erreur: 'Entrée vide' };
  }

  let e164: string;
  
  if (estDejaE164FR(propre)) {
    e164 = propre;
  } else if (estFormatNationalFR(propre)) {
    e164 = nationalVersE164(propre);
  } else if (propre.startsWith('33') && propre.length === 11 && REGEX_CHIFFRES_SEULEMENT.test(propre)) {
    // Format 33612345678 (sans +)
    e164 = '+' + propre;
  } else {
    return { 
      valide: false, 
      e164: null, 
      national: null, 
      international: null, 
      brut: propre, 
      erreur: 'Format non reconnu (attendu: 0X XX XX XX XX ou +33 X XX XX XX XX)' 
    };
  }

  const validation = validerTypeFR(e164);
  if (!validation.valide) {
    return { valide: false, e164: null, national: null, international: null, brut: propre, erreur: validation.erreur };
  }

  return {
    valide: true,
    e164,
    national: formaterNational(e164),
    international: formaterInternational(e164),
    brut: e164.replace(/\D/g, ''),
  };
}

/**
 * Vérification rapide : true si valide France
 */
export function estTelephoneFRValide(entree: string): boolean {
  return normaliserTelephoneFR(entree).valide;
}

/**
 * Extrait le type (mobile/fixe) si valide
 */
export function getTypeTelephoneFR(entree: string): 'mobile' | 'fixe' | null {
  const res = normaliserTelephoneFR(entree);
  if (!res.valide) return null;
  const validation = validerTypeFR(res.e164!);
  // validation.type est 'mobile' | 'fixe' | 'inconnu', mais res.valide=true garantit mobile|fixe
  return validation.type as 'mobile' | 'fixe';
}
