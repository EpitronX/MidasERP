import { describe, it, expect } from "vitest";
import { construireFonctionsHote } from "./modules-sandbox";

describe("construireFonctionsHote (D3 : liste fermée de capacités)", () => {
  const contexte = { nomClient: "Association simulée", sousDomaine: "association-simulee" };

  it("n'expose aucune fonction hôte sans capacité approuvée", async () => {
    const fonctions = construireFonctionsHote([], contexte);
    expect(Object.keys(fonctions!.midas)).toHaveLength(0);
  });

  it("n'expose une fonction que si sa capacité est approuvée", async () => {
    const fonctions = construireFonctionsHote(["lire_identite_client"], contexte);
    expect(Object.keys(fonctions!.midas)).toEqual(["lire_identite_client"]);
  });

  it("ignore une capacité qui n'existe pas dans la liste fermée", async () => {
    const fonctions = construireFonctionsHote(["capacite_inventee"], contexte);
    expect(Object.keys(fonctions!.midas)).toHaveLength(0);
  });
});
