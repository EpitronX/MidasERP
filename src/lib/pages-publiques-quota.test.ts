import { describe, expect, it } from "vitest";
import { evaluerPlafondPages, evaluerPlafondPhotos } from "./pages-publiques-quota";

describe("evaluerPlafondPages", () => {
  it("autorise sans plafond (Pro/Custom)", () => {
    expect(evaluerPlafondPages(null, 500)).toEqual({ autorise: true });
  });

  it("autorise sous le plafond", () => {
    expect(evaluerPlafondPages(3, 2)).toEqual({ autorise: true });
  });

  it("refuse au plafond atteint", () => {
    const decision = evaluerPlafondPages(3, 3);
    expect(decision.autorise).toBe(false);
  });
});

describe("evaluerPlafondPhotos", () => {
  it("autorise 1 photo au palier gratuit", () => {
    expect(evaluerPlafondPhotos(1, 1)).toEqual({ autorise: true });
  });

  it("refuse une 2e photo au palier gratuit", () => {
    const decision = evaluerPlafondPhotos(1, 2);
    expect(decision.autorise).toBe(false);
    if (!decision.autorise) {
      expect(decision.message).toContain("1 photo");
    }
  });

  it("autorise plus de photos à un palier supérieur", () => {
    expect(evaluerPlafondPhotos(10, 5)).toEqual({ autorise: true });
  });
});
