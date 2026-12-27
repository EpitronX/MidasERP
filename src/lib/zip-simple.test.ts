import { describe, expect, it } from "vitest";
import AdmZip from "adm-zip";
import { creerZip, versCsv } from "./zip-simple";

describe("creerZip", () => {
  it("produit une archive lisible contenant les fichiers attendus", () => {
    const zip = creerZip([
      { nom: "a.csv", contenu: "x,y\n1,2" },
      { nom: "b.csv", contenu: "" },
    ]);

    const lu = new AdmZip(zip);
    const entrees = lu.getEntries().map((e) => e.entryName).sort();
    expect(entrees).toEqual(["a.csv", "b.csv"]);
    expect(lu.readAsText("a.csv")).toBe("x,y\n1,2");
    expect(lu.readAsText("b.csv")).toBe("");
  });
});

describe("versCsv", () => {
  it("échappe les valeurs contenant une virgule ou un retour à la ligne", () => {
    const csv = versCsv([{ nom: "Dupont, Jean", note: "ligne1\nligne2" }]);
    expect(csv).toBe('nom,note\n"Dupont, Jean","ligne1\nligne2"');
  });

  it("renvoie une chaîne vide pour une liste vide", () => {
    expect(versCsv([])).toBe("");
  });
});
