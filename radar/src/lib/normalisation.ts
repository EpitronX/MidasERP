// Normalisation de noms pour la déduplication (structures, lieux, titres
// d'événements). Minuscules, sans accents ni ponctuation, mots vides
// retirés, numéro d'édition extrait à part.

const MOTS_VIDES = [
  "soiree",
  "soirees",
  "plateau",
  "plateaux",
  "comedy",
  "club",
  "stand",
  "up",
  "standup",
  "show",
  "le",
  "la",
  "les",
  "un",
  "une",
  "de",
  "du",
  "des",
  "a",
  "au",
];

function retirerAccents(texte: string): string {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export interface NomNormalise {
  normalise: string;
  numeroEdition: number | null;
}

export function normaliserNom(nomBrut: string): NomNormalise {
  let texte = retirerAccents(nomBrut.toLowerCase());

  // Extrait un numéro d'édition ("#3", "n°3", "3eme", "3e") avant de le
  // retirer du texte comparé par similarité.
  let numeroEdition: number | null = null;
  const matchEdition = texte.match(/(?:#|n[°o]\s*|°)\s*(\d+)|(\d+)\s*(?:eme|e)\b/);
  if (matchEdition) {
    numeroEdition = parseInt(matchEdition[1] ?? matchEdition[2], 10);
  }

  texte = texte
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\d+/g, " ")
    .split(/\s+/)
    .filter((mot) => mot.length > 0 && !MOTS_VIDES.includes(mot))
    .sort() // l'ordre des mots ne doit pas empêcher un rapprochement
    .join(" ")
    .trim();

  return { normalise: texte, numeroEdition };
}

// Similarité de Jaro-Winkler, utilisée pour comparer deux noms normalisés.
export function jaroWinkler(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length === 0 || b.length === 0) return 0;

  const matchDistance = Math.max(Math.floor(Math.max(a.length, b.length) / 2) - 1, 0);
  const aMatches = new Array(a.length).fill(false);
  const bMatches = new Array(b.length).fill(false);
  let matches = 0;

  for (let i = 0; i < a.length; i++) {
    const debut = Math.max(0, i - matchDistance);
    const fin = Math.min(i + matchDistance + 1, b.length);
    for (let j = debut; j < fin; j++) {
      if (bMatches[j] || a[i] !== b[j]) continue;
      aMatches[i] = true;
      bMatches[j] = true;
      matches++;
      break;
    }
  }

  if (matches === 0) return 0;

  let transpositions = 0;
  let k = 0;
  for (let i = 0; i < a.length; i++) {
    if (!aMatches[i]) continue;
    while (!bMatches[k]) k++;
    if (a[i] !== b[k]) transpositions++;
    k++;
  }
  transpositions = transpositions / 2;

  const jaro =
    (matches / a.length + matches / b.length + (matches - transpositions) / matches) / 3;

  let prefixe = 0;
  for (let i = 0; i < Math.min(4, a.length, b.length); i++) {
    if (a[i] === b[i]) prefixe++;
    else break;
  }

  return jaro + prefixe * 0.1 * (1 - jaro);
}

// Distance géographique à vol d'oiseau (formule de Haversine), en mètres.
export function distanceMetres(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export const RAYON_MEME_LIEU_METRES = 200;
