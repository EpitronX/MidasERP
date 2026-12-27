import { describe, it, expect } from "vitest";
import { calculerScoreSante } from "./sante";

describe("calculerScoreSante", () => {
  it("retourne 100 sans historique suffisant (moins de 2 semaines)", () => {
    expect(calculerScoreSante(0, [])).toBe(100);
    expect(calculerScoreSante(5, [10])).toBe(100);
  });

  it("retourne 100 quand l'activité se maintient au niveau de la moyenne", () => {
    expect(calculerScoreSante(20, [20, 20, 20, 20])).toBe(100);
  });

  it("détecte une baisse d'adoption (score réduit proportionnellement)", () => {
    expect(calculerScoreSante(10, [20, 20, 20, 20])).toBe(50);
  });

  it("détecte une hausse d'activité, plafonnée à 100", () => {
    expect(calculerScoreSante(40, [20, 20, 20, 20])).toBe(100);
  });

  it("ne signale pas de baisse pour une reprise d'un client déjà inactif", () => {
    expect(calculerScoreSante(3, [0, 0, 0, 0])).toBe(100);
  });

  it("reste à 0 pour un client toujours inactif", () => {
    expect(calculerScoreSante(0, [0, 0, 0, 0])).toBe(0);
  });
});
