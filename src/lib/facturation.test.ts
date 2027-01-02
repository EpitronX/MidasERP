import { describe, it, expect } from "vitest";
import { calculerMontantsFacture, formaterNumeroFacture } from "./facturation";

describe("calculerMontantsFacture", () => {
  it("calcule HT, TVA et TTC pour une ligne simple", () => {
    const resultat = calculerMontantsFacture(
      [{ libelle: "Prestation", quantite: 1, prixUnitaireHt: 100 }],
      20,
    );
    expect(resultat).toEqual({
      montantHt: "100.00",
      montantTva: "20.00",
      montantTtc: "120.00",
      ventilationTva: [{ taux: 20, montantHt: "100.00", montantTva: "20.00" }],
    });
  });

  it("cumule plusieurs lignes avec quantités", () => {
    const resultat = calculerMontantsFacture(
      [
        { libelle: "Billet", quantite: 3, prixUnitaireHt: 15 },
        { libelle: "Boisson", quantite: 2, prixUnitaireHt: 5 },
      ],
      20,
    );
    expect(resultat.montantHt).toBe("55.00");
    expect(resultat.montantTtc).toBe("66.00");
  });

  it("arrondit au centime sans dérive (0.1 + 0.2)", () => {
    const resultat = calculerMontantsFacture(
      [{ libelle: "Divers", quantite: 1, prixUnitaireHt: 0.1 + 0.2 }],
      0,
    );
    expect(resultat.montantHt).toBe("0.30");
  });

  it("renvoie des montants nuls pour une facture sans ligne", () => {
    const resultat = calculerMontantsFacture([], 20);
    expect(resultat).toEqual({
      montantHt: "0.00",
      montantTva: "0.00",
      montantTtc: "0.00",
      ventilationTva: [],
    });
  });

  it("ventile par taux quand les lignes ont des taux de TVA différents (multi-taux PME)", () => {
    const resultat = calculerMontantsFacture(
      [
        { libelle: "Restauration", quantite: 2, prixUnitaireHt: 10, tauxTva: 10 },
        { libelle: "Boutique", quantite: 1, prixUnitaireHt: 50, tauxTva: 20 },
      ],
      20,
    );
    expect(resultat.montantHt).toBe("70.00");
    expect(resultat.ventilationTva).toEqual([
      { taux: 10, montantHt: "20.00", montantTva: "2.00" },
      { taux: 20, montantHt: "50.00", montantTva: "10.00" },
    ]);
    expect(resultat.montantTva).toBe("12.00");
    expect(resultat.montantTtc).toBe("82.00");
  });
});

describe("formaterNumeroFacture", () => {
  it("formate une facture avec le préfixe FA et le zéro-padding", () => {
    expect(formaterNumeroFacture("facture", 2026, 7)).toBe("FA-2026-0007");
  });

  it("formate un avoir avec le préfixe AV", () => {
    expect(formaterNumeroFacture("avoir", 2026, 12)).toBe("AV-2026-0012");
  });

  it("ne tronque pas un numéro à plus de 4 chiffres", () => {
    expect(formaterNumeroFacture("facture", 2026, 12345)).toBe(
      "FA-2026-12345",
    );
  });
});
