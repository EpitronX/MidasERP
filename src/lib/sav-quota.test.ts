import { describe, it, expect } from "vitest";
import { evaluerQuotaSav } from "./sav-quota";

describe("evaluerQuotaSav", () => {
  it("n'est jamais hors forfait quand le plafond n'est pas configuré (Custom non négocié)", () => {
    expect(evaluerQuotaSav(50, null)).toEqual({
      ticketsCeMois: 50,
      plafond: null,
      horsForfait: false,
    });
  });

  it("reste dans le forfait tant que le plafond n'est pas dépassé", () => {
    expect(evaluerQuotaSav(2, 2)).toEqual({
      ticketsCeMois: 2,
      plafond: 2,
      horsForfait: false,
    });
  });

  it("signale hors forfait au-delà du plafond, sans jamais bloquer", () => {
    expect(evaluerQuotaSav(3, 2)).toEqual({
      ticketsCeMois: 3,
      plafond: 2,
      horsForfait: true,
    });
  });

  it("palier Découverte (plafond 0) : le premier ticket est déjà hors forfait", () => {
    expect(evaluerQuotaSav(1, 0)).toEqual({
      ticketsCeMois: 1,
      plafond: 0,
      horsForfait: true,
    });
  });
});
