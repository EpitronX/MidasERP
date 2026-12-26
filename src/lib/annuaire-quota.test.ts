import { describe, expect, it } from "vitest";
import { evaluerPlafondAnnuaire } from "./annuaire-quota";

describe("evaluerPlafondAnnuaire", () => {
  it("autorise sans plafond configuré (Pro/Custom)", () => {
    expect(evaluerPlafondAnnuaire(null, 100000)).toEqual({ autorise: true });
  });

  it("autorise sous le plafond", () => {
    expect(evaluerPlafondAnnuaire(150, 149)).toEqual({ autorise: true });
  });

  it("refuse au plafond atteint", () => {
    const decision = evaluerPlafondAnnuaire(150, 150);
    expect(decision.autorise).toBe(false);
    if (!decision.autorise) {
      expect(decision.raison).toBe("plafond_atteint");
      expect(decision.message).toContain("150");
    }
  });

  it("refuse au-delà du plafond", () => {
    expect(evaluerPlafondAnnuaire(150, 151).autorise).toBe(false);
  });
});
