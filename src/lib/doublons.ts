/**
 * Détection de doublons par distance de Levenshtein
 * Helper PUR — aucune I/O, aucune dépendance externe
 */

type DoublonResultat = {
  estDoublon: boolean;
  distance: number;
  seuil: number;
  candidat: string;
  existant: string;
};

/**
 * Calcule la distance de Levenshtein entre deux chaînes
 * Algorithme standard programmation dynamique O(n*m)
 * Retourne le nombre minimum d'opérations (insertion, suppression, substitution)
 */
export function distanceLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  // Optimisation : on utilise seulement 2 lignes (espace O(min(n,m)))
  let precedente = Array.from({ length: b.length + 1 }, (_, i) => i);
  let courante = new Array(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    courante[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cout = a[i - 1] === b[j - 1] ? 0 : 1;
      courante[j] = Math.min(
        precedente[j] + 1,      // suppression
        courante[j - 1] + 1,    // insertion
        precedente[j - 1] + cout // substitution
      );
    }
    // Swap
    [precedente, courante] = [courante, precedente];
  }

  return precedente[b.length];
}

/**
 * Normalise une chaîne pour comparaison : minuscules, trim, espaces multiples → simple
 */
function normaliserPourComparaison(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFC'); // normalisation Unicode
}

/**
 * Détecte si un candidat est un doublon d'un existant
 * @param candidat - Nouvelle valeur à vérifier
 * @param existants - Liste des valeurs existantes
 * @param seuil - Distance max pour considérer comme doublon (défaut: 2)
 * @returns Résultat détaillé du premier doublon trouvé, ou {estDoublon: false} si aucun
 */
export function detecterDoublon(
  candidat: string,
  existants: string[],
  seuil: number = 2
): DoublonResultat | { estDoublon: false } {
  const candidatNorm = normaliserPourComparaison(candidat);
  
  if (!candidatNorm) {
    return { estDoublon: false };
  }

  for (const existant of existants) {
    const existantNorm = normaliserPourComparaison(existant);
    if (!existantNorm) continue;
    
    const distance = distanceLevenshtein(candidatNorm, existantNorm);
    if (distance <= seuil) {
      return {
        estDoublon: true,
        distance,
        seuil,
        candidat,
        existant,
      };
    }
  }

  return { estDoublon: false };
}

/**
 * Détecte tous les doublons potentiels (pas seulement le premier)
 */
export function detecterTousDoublons(
  candidat: string,
  existants: string[],
  seuil: number = 2
): DoublonResultat[] {
  const candidatNorm = normaliserPourComparaison(candidat);
  const resultats: DoublonResultat[] = [];
  
  if (!candidatNorm) return resultats;

  for (const existant of existants) {
    const existantNorm = normaliserPourComparaison(existant);
    if (!existantNorm) continue;
    
    const distance = distanceLevenshtein(candidatNorm, existantNorm);
    if (distance <= seuil) {
      resultats.push({
        estDoublon: true,
        distance,
        seuil,
        candidat,
        existant,
      });
    }
  }

  return resultats.sort((a, b) => a.distance - b.distance);
}

/**
 * Version spécialisée pour emails : compare la partie locale (avant @)
 * Utile pour détecter "john.doe@domain.com" vs "john.doe@autre.com"
 */
export function detecterDoublonEmail(
  candidat: string,
  existants: string[],
  seuil: number = 1
): DoublonResultat | { estDoublon: false } {
  const extraireLocal = (email: string) => email.split('@')[0]?.toLowerCase() || '';
  const candidatLocal = extraireLocal(candidat);
  
  if (!candidatLocal) return { estDoublon: false };

  for (const existant of existants) {
    const existantLocal = extraireLocal(existant);
    if (!existantLocal) continue;
    
    const distance = distanceLevenshtein(candidatLocal, existantLocal);
    if (distance <= seuil) {
      return {
        estDoublon: true,
        distance,
        seuil,
        candidat,
        existant,
      };
    }
  }

  return { estDoublon: false };
}

/**
 * Version spécialisée pour noms : compare prénom + nom normalisés
 * Gère "Jean Dupont" vs "Dupont Jean" (distance > seuil par défaut)
 */
export function detecterDoublonNom(
  candidat: string,
  existants: string[],
  seuil: number = 2
): DoublonResultat | { estDoublon: false } {
  // Normalise : "Jean  Dupont" → "jean dupont", "DUPONT Jean" → "dupont jean"
  const normaliserNom = (nom: string) => 
    normaliserPourComparaison(nom).split(' ').sort().join(' ');
  
  const candidatNorm = normaliserNom(candidat);
  if (!candidatNorm) return { estDoublon: false };

  for (const existant of existants) {
    const existantNorm = normaliserNom(existant);
    if (!existantNorm) continue;
    
    const distance = distanceLevenshtein(candidatNorm, existantNorm);
    if (distance <= seuil) {
      return {
        estDoublon: true,
        distance,
        seuil,
        candidat,
        existant,
      };
    }
  }

  return { estDoublon: false };
}
