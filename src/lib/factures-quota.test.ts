import { describe, expect, it } from "vitest";
import { evaluerPlafondFactures } from "./factures-quota";

describe("evaluerPlafondFactures", () => {
  it("autorise toujours quand le plafond est null (Pro/Custom)", () => {
    expect(evaluerPlafondFactures(null, 1000)).toEqual({ autorise: true });
  });

  it("autorise sous le plafond", () => {
    expect(evaluerPlafondFactures(10, 9)).toEqual({ autorise: true });
  });

  it("refuse au plafond atteint", () => {
    const decision = evaluerPlafondFactures(10, 10);
    expect(decision.autorise).toBe(false);
    if (!decision.autorise) {
      expect(decision.raison).toBe("plafond_atteint");
      expect(decision.message).toContain("10 facture");
    }
  });
});
