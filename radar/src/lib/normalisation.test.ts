import { describe, it, expect } from "vitest";
import { normaliserNom, jaroWinkler, distanceMetres } from "./normalisation";

describe("normaliserNom", () => {
  it("retire les accents, la ponctuation et les mots vides", () => {
    const a = normaliserNom("Pesto Comedy Club #3");
    const b = normaliserNom("PESTO comedy club n°3 Schiltigheim");
    expect(a.numeroEdition).toBe(3);
    expect(b.numeroEdition).toBe(3);
    // Les deux noms normalisés doivent partager le mot distinctif "pesto"
    // et "schiltigheim" doit rester (ce n'est pas un mot vide).
    expect(a.normalise).toContain("pesto");
    expect(b.normalise).toContain("pesto");
    expect(b.normalise).toContain("schiltigheim");
  });

  it("garde un nom distinctif sans mots vides", () => {
    const r = normaliserNom("Stand-up à la Cab'Anne");
    expect(r.normalise).not.toContain("stand");
    expect(r.normalise).toContain("cab");
  });
});

describe("jaroWinkler", () => {
  it("renvoie 1 pour deux chaînes identiques", () => {
    expect(jaroWinkler("pesto", "pesto")).toBe(1);
  });

  it("renvoie un score élevé pour des noms proches", () => {
    const score = jaroWinkler("pesto schiltigheim", "pesto comedy schiltigheim");
    expect(score).toBeGreaterThan(0.7);
  });

  it("renvoie un score faible pour des noms différents", () => {
    const score = jaroWinkler("pesto", "bretzel");
    expect(score).toBeLessThan(0.6);
  });
});

describe("distanceMetres", () => {
  it("renvoie 0 pour le même point", () => {
    expect(distanceMetres(48.58, 7.75, 48.58, 7.75)).toBeCloseTo(0, 3);
  });

  it("approxime la distance Strasbourg-Nancy (environ 100 km)", () => {
    const d = distanceMetres(48.5734, 7.7521, 48.6921, 6.1844);
    expect(d).toBeGreaterThan(90000);
    expect(d).toBeLessThan(130000);
  });
});
