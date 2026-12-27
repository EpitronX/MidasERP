import { describe, expect, it } from "vitest";
import { evaluerPlafondAdherents } from "./adherents-quota";

describe("evaluerPlafondAdherents", () => {
  it("autorise toujours quand le plafond est null (Pro/Custom)", () => {
    expect(evaluerPlafondAdherents(null, 10_000)).toEqual({ autorise: true });
  });

  it("autorise sous le plafond", () => {
    expect(evaluerPlafondAdherents(50, 49)).toEqual({ autorise: true });
  });

  it("refuse au plafond atteint", () => {
    const decision = evaluerPlafondAdherents(50, 50);
    expect(decision.autorise).toBe(false);
    if (!decision.autorise) {
      expect(decision.raison).toBe("plafond_atteint");
      expect(decision.message).toContain("50 adhérent");
    }
  });

  it("refuse au-delà du plafond", () => {
    expect(evaluerPlafondAdherents(50, 51).autorise).toBe(false);
  });
});
