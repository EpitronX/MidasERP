/**
 * Calcule les points d'une polyline SVG pour une sparkline.
 * Fonction PURE — aucune I/O, aucune dépendance externe.
 *
 * @param valeurs  Série de valeurs numériques (ordre chronologique).
 * @param largeur  Largeur du viewport SVG (px).
 * @param hauteur  Hauteur du viewport SVG (px).
 * @param padding  Marge intérieure (px, défaut 2).
 * @returns Chaîne de points "x1,y1 x2,y2 ..." pour <polyline points="...">.
 *          Chaîne vide si la série est vide ou les dimensions sont inutilisables.
 */
export function calcPointsSparkline(
  valeurs: number[],
  largeur: number,
  hauteur: number,
  padding = 2,
): string {
  if (valeurs.length === 0) return "";
  if (!Number.isFinite(largeur) || !Number.isFinite(hauteur)) return "";
  if (largeur <= 0 || hauteur <= 0) return "";

  const p = Number.isFinite(padding) && padding >= 0 ? padding : 0;
  const innerW = largeur - p * 2;
  const innerH = hauteur - p * 2;
  if (innerW <= 0 || innerH <= 0) return "";

  const midY = arrondi(p + innerH / 2);
  const gauche = arrondi(p);
  const droite = arrondi(p + innerW);

  // Une seule valeur : ligne horizontale centrée (rendu stable).
  if (valeurs.length === 1) {
    const v = valeurs[0];
    if (!Number.isFinite(v)) return `${gauche},${midY} ${droite},${midY}`;
    return `${gauche},${midY} ${droite},${midY}`;
  }

  const serie = valeurs.map((v) => (Number.isFinite(v) ? v : 0));
  let min = serie[0];
  let max = serie[0];
  for (let i = 1; i < serie.length; i++) {
    const v = serie[i];
    if (v < min) min = v;
    if (v > max) max = v;
  }

  // Série plate : ligne horizontale au milieu.
  if (max === min) {
    return serie
      .map((_, i) => {
        const x = p + (i / (serie.length - 1)) * innerW;
        return `${arrondi(x)},${midY}`;
      })
      .join(" ");
  }

  const amplitude = max - min;
  return serie
    .map((v, i) => {
      const x = p + (i / (serie.length - 1)) * innerW;
      // y inversé : valeur haute => proche du haut (petit y).
      const ratio = (v - min) / amplitude;
      const y = p + (1 - ratio) * innerH;
      return `${arrondi(x)},${arrondi(y)}`;
    })
    .join(" ");
}

/** Arrondit à 2 décimales pour des points SVG compacts et stables. */
function arrondi(n: number): number {
  return Math.round(n * 100) / 100;
}
