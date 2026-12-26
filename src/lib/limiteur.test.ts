import { describe, it, expect } from "vitest";
import { estLimite, enregistrerEchec, reinitialiser } from "./limiteur";

describe("limiteur de tentatives", () => {
  it("n'est pas limité avant d'atteindre le seuil", () => {
    const cle = "test:seuil@exemple.fr";
    for (let i = 0; i < 4; i += 1) {
      enregistrerEchec(cle);
    }
    expect(estLimite(cle)).toBe(false);
  });

  it("se limite au bout de 5 échecs", () => {
    const cle = "test:limite@exemple.fr";
    for (let i = 0; i < 5; i += 1) {
      enregistrerEchec(cle);
    }
    expect(estLimite(cle)).toBe(true);
  });

  it("se réinitialise explicitement", () => {
    const cle = "test:reset@exemple.fr";
    for (let i = 0; i < 5; i += 1) {
      enregistrerEchec(cle);
    }
    expect(estLimite(cle)).toBe(true);
    reinitialiser(cle);
    expect(estLimite(cle)).toBe(false);
  });

  it("ne confond pas deux clés différentes", () => {
    enregistrerEchec("test:a@exemple.fr");
    expect(estLimite("test:b@exemple.fr")).toBe(false);
  });
});
