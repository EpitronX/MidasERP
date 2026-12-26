import { describe, expect, it } from "vitest";
import { calculerExpiration, estExpiree } from "./expiration-pages";

describe("calculerExpiration", () => {
  it("retourne null sans plafond (paliers payants)", () => {
    expect(calculerExpiration(null)).toBeNull();
  });

  it("ajoute le nombre de jours donné", () => {
    const resultat = calculerExpiration(365, new Date("2026-01-01T00:00:00Z"));
    expect(resultat).toBe("2027-01-01");
  });
});

describe("estExpiree", () => {
  it("jamais expirée si expireLe est null", () => {
    expect(estExpiree(null)).toBe(false);
  });

  it("pas expirée avant la date", () => {
    expect(estExpiree("2027-01-01", new Date("2026-06-01T00:00:00Z"))).toBe(false);
  });

  it("expirée après la date", () => {
    expect(estExpiree("2026-01-01", new Date("2026-06-01T00:00:00Z"))).toBe(true);
  });

  it("pas encore expirée le jour même", () => {
    expect(estExpiree("2026-06-01", new Date("2026-06-01T00:00:00Z"))).toBe(false);
  });
});
