import { describe, expect, it } from "vitest";

import { calcPointsSparkline } from "./sparkline";

describe("calcPointsSparkline", () => {
  it("retourne une chaîne vide pour une série vide", () => {
    expect(calcPointsSparkline([], 100, 40)).toBe("");
  });

  it("retourne une ligne horizontale centrée pour une valeur unique", () => {
    const points = calcPointsSparkline([42], 100, 40, 2);
    expect(points).toBe("2,20 98,20");
  });

  it("retourne une ligne horizontale pour une série plate", () => {
    const points = calcPointsSparkline([5, 5, 5, 5], 100, 40, 2);
    const paires = points.split(" ");
    expect(paires).toHaveLength(4);
    // Toutes les ordonnées au milieu (padding 2, hauteur 40 => milieu 20).
    for (const paire of paires) {
      const [, y] = paire.split(",").map(Number);
      expect(y).toBe(20);
    }
    // Bornes X : premier au padding gauche, dernier au padding droit.
    expect(Number(paires[0].split(",")[0])).toBe(2);
    expect(Number(paires[3].split(",")[0])).toBe(98);
  });

  it("normalise une série croissante dans les bornes (y inversé)", () => {
    const points = calcPointsSparkline([0, 50, 100], 100, 40, 2);
    const paires = points.split(" ").map((p) => p.split(",").map(Number));
    expect(paires).toHaveLength(3);
    // x croissants
    expect(paires[0][0]).toBe(2);
    expect(paires[1][0]).toBe(50);
    expect(paires[2][0]).toBe(98);
    // y : valeur min (0) => bas (grand y = padding + innerH = 38)
    //      valeur max (100) => haut (petit y = padding = 2)
    expect(paires[0][1]).toBe(38);
    expect(paires[1][1]).toBe(20);
    expect(paires[2][1]).toBe(2);
    // Toutes les coordonnées dans les bornes [padding, dimension-padding]
    for (const [x, y] of paires) {
      expect(x).toBeGreaterThanOrEqual(2);
      expect(x).toBeLessThanOrEqual(98);
      expect(y).toBeGreaterThanOrEqual(2);
      expect(y).toBeLessThanOrEqual(38);
    }
  });

  it("gère une série décroissante", () => {
    const points = calcPointsSparkline([100, 50, 0], 100, 40, 2);
    const paires = points.split(" ").map((p) => p.split(",").map(Number));
    // premier (max) en haut, dernier (min) en bas
    expect(paires[0][1]).toBe(2);
    expect(paires[2][1]).toBe(38);
    // décroissance monotone des valeurs => y croissant
    expect(paires[0][1]).toBeLessThan(paires[1][1]);
    expect(paires[1][1]).toBeLessThan(paires[2][1]);
  });

  it("respecte le padding personnalisé", () => {
    const points = calcPointsSparkline([10, 20], 200, 100, 10);
    const paires = points.split(" ").map((p) => p.split(",").map(Number));
    expect(paires[0][0]).toBe(10); // gauche = padding
    expect(paires[1][0]).toBe(190); // droite = largeur - padding
    expect(paires[0][1]).toBe(90); // min => bas
    expect(paires[1][1]).toBe(10); // max => haut
  });

  it("retourne une chaîne vide si les dimensions sont inutilisables", () => {
    expect(calcPointsSparkline([1, 2, 3], 0, 40)).toBe("");
    expect(calcPointsSparkline([1, 2, 3], 100, 0)).toBe("");
    expect(calcPointsSparkline([1, 2, 3], -10, 40)).toBe("");
    // padding trop grand
    expect(calcPointsSparkline([1, 2, 3], 10, 10, 10)).toBe("");
  });

  it("reste sûr avec des valeurs non finies", () => {
    const points = calcPointsSparkline([0, Number.NaN, 10], 100, 40, 2);
    // Ne doit pas contenir NaN
    expect(points).not.toContain("NaN");
    expect(points.split(" ")).toHaveLength(3);
  });
});
