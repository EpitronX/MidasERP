import { jaroWinkler, normaliserNom, distanceMetres, RAYON_MEME_LIEU_METRES } from "./normalisation";

export const SEUIL_FUSION_AUTO = 0.85;
export const SEUIL_CONFIRMATION = 0.6;

export interface EvenementPourDedup {
  titre: string;
  date: string; // AAAA-MM-JJ
  heureMinutes: number | null; // minutes depuis minuit, ou null si inconnue
  lienBilletterie: string | null;
  identifiantSource: string | null;
  lieu: { latitude: number; longitude: number } | null;
  lieuId: string | null;
}

export type DecisionDoublon = "fusionner" | "confirmer" | "distinct";

export interface ResultatDedup {
  score: number;
  decision: DecisionDoublon;
  motif: string;
}

function memeJour(a: EvenementPourDedup, b: EvenementPourDedup): boolean {
  return a.date === b.date;
}

function heuresProches(a: EvenementPourDedup, b: EvenementPourDedup, toleranceMinutes = 30): boolean {
  if (a.heureMinutes === null || b.heureMinutes === null) return false;
  return Math.abs(a.heureMinutes - b.heureMinutes) <= toleranceMinutes;
}

function memeLieuCanonique(a: EvenementPourDedup, b: EvenementPourDedup): boolean {
  if (a.lieuId && b.lieuId) return a.lieuId === b.lieuId;
  if (a.lieu && b.lieu) {
    return (
      distanceMetres(a.lieu.latitude, a.lieu.longitude, b.lieu.latitude, b.lieu.longitude) <
      RAYON_MEME_LIEU_METRES
    );
  }
  return false;
}

function lieuProche(a: EvenementPourDedup, b: EvenementPourDedup, rayonMetres = 2000): boolean {
  if (!a.lieu || !b.lieu) return false;
  return distanceMetres(a.lieu.latitude, a.lieu.longitude, b.lieu.latitude, b.lieu.longitude) <= rayonMetres;
}

// Compare deux événements et renvoie un score de similarité entre 0 et 1,
// avec la décision qui en découle selon les seuils réglables.
export function evaluerDoublon(
  a: EvenementPourDedup,
  b: EvenementPourDedup,
): ResultatDedup {
  // Certitude : même URL de billetterie.
  if (a.lienBilletterie && b.lienBilletterie && a.lienBilletterie === b.lienBilletterie) {
    return { score: 1, decision: "fusionner", motif: "même lien de billetterie" };
  }

  // Certitude : même identifiant de source (même connecteur, même id).
  if (
    a.identifiantSource &&
    b.identifiantSource &&
    a.identifiantSource === b.identifiantSource
  ) {
    return { score: 1, decision: "fusionner", motif: "même identifiant de source" };
  }

  // Certitude : même date + heure à 30 minutes près + même lieu canonique.
  if (memeJour(a, b) && heuresProches(a, b) && memeLieuCanonique(a, b)) {
    return { score: 0.95, decision: "fusionner", motif: "même date, heure proche, même lieu" };
  }

  if (!memeJour(a, b)) {
    return { score: 0, decision: "distinct", motif: "dates différentes" };
  }

  // Probable : même date, lieu proche, similarité de nom.
  const nomA = normaliserNom(a.titre);
  const nomB = normaliserNom(b.titre);
  const similariteNom = jaroWinkler(nomA.normalise, nomB.normalise);
  const procheGeo = lieuProche(a, b) || memeLieuCanonique(a, b);

  // Deux représentations le même soir au même endroit peuvent être
  // distinctes : un numéro d'édition différent ou une heure clairement
  // différente fait pencher vers "distinct" malgré des noms proches.
  if (
    procheGeo &&
    a.heureMinutes !== null &&
    b.heureMinutes !== null &&
    Math.abs(a.heureMinutes - b.heureMinutes) >= 120
  ) {
    return { score: Math.min(similariteNom * 0.5, 0.5), decision: "distinct", motif: "heures trop différentes" };
  }
  if (
    nomA.numeroEdition !== null &&
    nomB.numeroEdition !== null &&
    nomA.numeroEdition !== nomB.numeroEdition
  ) {
    return { score: Math.min(similariteNom * 0.5, 0.5), decision: "distinct", motif: "numéros d'édition différents" };
  }

  if (!procheGeo) {
    return { score: similariteNom * 0.4, decision: "distinct", motif: "lieux éloignés" };
  }

  const score = Math.min(0.5 + similariteNom * 0.45, 0.94);
  const decision: DecisionDoublon =
    score >= SEUIL_FUSION_AUTO ? "fusionner" : score >= SEUIL_CONFIRMATION ? "confirmer" : "distinct";

  return { score, decision, motif: `date et lieu proches, similarité de nom ${similariteNom.toFixed(2)}` };
}
