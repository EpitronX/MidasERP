import { describe, it, expect } from "vitest";
import { calculerCotisationsUrssaf } from "./urssaf";

describe("calculerCotisationsUrssaf", () => {
  it("applique le taux prestations de services BIC (21,2 %)", () => {
    const resultat = calculerCotisationsUrssaf(1000, "prestations_bic");
    expect(resultat.taux).toBe(21.2);
    expect(resultat.montantCotisations).toBe("212.00");
    expect(resultat.montantNet).toBe("788.00");
  });

  it("applique le taux vente de marchandises (12,3 %)", () => {
    const resultat = calculerCotisationsUrssaf(1000, "vente_marchandises");
    expect(resultat.montantCotisations).toBe("123.00");
  });

  it("renvoie zéro sur un chiffre d'affaires nul", () => {
    const resultat = calculerCotisationsUrssaf(0, "liberale_cipav");
    expect(resultat.montantCotisations).toBe("0.00");
    expect(resultat.montantNet).toBe("0.00");
  });
});
