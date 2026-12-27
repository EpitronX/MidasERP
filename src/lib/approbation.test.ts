import { describe, expect, it } from "vitest";
import { depasseSeuil } from "./approbation";

describe("depasseSeuil", () => {
  it("renvoie faux si le seuil est désactivé (null)", () => {
    expect(depasseSeuil(100000, null)).toBe(false);
  });

  it("renvoie faux sous le seuil", () => {
    expect(depasseSeuil(499.99, 500)).toBe(false);
  });

  it("renvoie vrai au seuil ou au-delà", () => {
    expect(depasseSeuil(500, 500)).toBe(true);
    expect(depasseSeuil(500.01, 500)).toBe(true);
  });

  it("compare la valeur absolue (mouvement en sens négatif)", () => {
    expect(depasseSeuil(-600, 500)).toBe(true);
  });
});
