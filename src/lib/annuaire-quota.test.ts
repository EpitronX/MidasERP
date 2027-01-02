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

  it("refuse si le plafond est NaN", () => {
    const decision = evaluerPlafondAnnuaire(Number.NaN, 0);
    expect(decision.autorise).toBe(false);
    if (!decision.autorise) {
      expect(decision.raison).toBe("quota_invalide");
    }
  });

  it("refuse si le plafond est Infinity ou -Infinity", () => {
    expect(evaluerPlafondAnnuaire(Number.POSITIVE_INFINITY, 0).autorise).toBe(
      false,
    );
    expect(evaluerPlafondAnnuaire(Number.NEGATIVE_INFINITY, 0).autorise).toBe(
      false,
    );
  });

  it("refuse si le plafond n'est pas numérique", () => {
    const decision = evaluerPlafondAnnuaire("150" as unknown as number, 0);
    expect(decision.autorise).toBe(false);
    if (!decision.autorise) {
      expect(decision.raison).toBe("quota_invalide");
      expect(decision.message).toContain("invalide");
    }
  });

  it("refuse si le nombre actuel est non fini même sous le plafond", () => {
    expect(evaluerPlafondAnnuaire(150, Number.NaN).autorise).toBe(false);
    expect(evaluerPlafondAnnuaire(150, Number.POSITIVE_INFINITY).autorise).toBe(
      false,
    );
    expect(evaluerPlafondAnnuaire(null, Number.NaN).autorise).toBe(true);
  });
});
