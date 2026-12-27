import { describe, expect, it } from "vitest";
import { proposerCotisations, suggererDonateurs } from "./rapprochement-bancaire";

describe("proposerCotisations", () => {
  const cotisations = [
    { id: "c1", adherentNom: "Jean Dupont", annee: 2026, montant: "30" },
    { id: "c2", adherentNom: "Marie Martin", annee: 2026, montant: "50.00" },
  ];

  it("propose les cotisations au montant exact", () => {
    expect(proposerCotisations(30, cotisations)).toEqual([cotisations[0]]);
  });

  it("tolère les écarts d'arrondi flottant", () => {
    expect(proposerCotisations(50.0001, cotisations)).toEqual([cotisations[1]]);
  });

  it("ne propose rien pour un montant négatif (débit)", () => {
    expect(proposerCotisations(-30, cotisations)).toEqual([]);
  });

  it("ne propose rien si aucun montant ne correspond", () => {
    expect(proposerCotisations(99, cotisations)).toEqual([]);
  });
});

describe("suggererDonateurs", () => {
  const contacts = [
    { id: "ct1", nom: "Société Générale Mécénat" },
    { id: "ct2", nom: "Jean Dupont" },
  ];

  it("suggère un contact dont le nom apparaît dans le libellé, accents/casse ignorés", () => {
    expect(suggererDonateurs("VIR JEAN DUPONT DON", contacts)).toEqual([contacts[1]]);
  });

  it("ne suggère rien si aucun nom ne correspond", () => {
    expect(suggererDonateurs("VIREMENT INCONNU", contacts)).toEqual([]);
  });

  it("renvoie une liste vide pour un libellé vide", () => {
    expect(suggererDonateurs("", contacts)).toEqual([]);
  });
});
