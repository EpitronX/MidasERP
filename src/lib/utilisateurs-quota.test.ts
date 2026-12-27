import { describe, expect, it } from "vitest";
import { evaluerPlafondUtilisateurs } from "./utilisateurs-quota";

describe("evaluerPlafondUtilisateurs", () => {
  it("autorise toujours quand le plafond est null (Pro/Custom)", () => {
    expect(evaluerPlafondUtilisateurs(null, 500)).toEqual({ autorise: true });
  });

  it("autorise sous le plafond", () => {
    expect(evaluerPlafondUtilisateurs(3, 2)).toEqual({ autorise: true });
  });

  it("refuse au plafond atteint", () => {
    const decision = evaluerPlafondUtilisateurs(3, 3);
    expect(decision.autorise).toBe(false);
    if (!decision.autorise) {
      expect(decision.raison).toBe("plafond_atteint");
      expect(decision.message).toContain("3 utilisateur");
    }
  });
});
