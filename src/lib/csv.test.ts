import { describe, expect, it } from "vitest";
import { genererCsv, parserCsv, validerLignesCsv } from "./csv";

describe("parserCsv", () => {
  it("découpe les lignes et colonnes simples", () => {
    expect(parserCsv("a,b,c\n1,2,3")).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });

  it("gère les champs entre guillemets avec virgule et guillemet échappé", () => {
    expect(parserCsv('nom,note\n"Dupont, Jean","il a dit ""oui"""')).toEqual([
      ["nom", "note"],
      ["Dupont, Jean", 'il a dit "oui"'],
    ]);
  });

  it("gère un retour à la ligne dans un champ cité", () => {
    expect(parserCsv('a\n"ligne1\nligne2"')).toEqual([["a"], ["ligne1\nligne2"]]);
  });
});

describe("genererCsv", () => {
  it("échappe les champs contenant une virgule", () => {
    expect(genererCsv(["nom"], [["Dupont, Jean"]])).toBe(
      'nom\r\n"Dupont, Jean"\r\n',
    );
  });
});

describe("validerLignesCsv", () => {
  it("sépare les lignes valides des erreurs sans rien insérer", () => {
    const rapport = validerLignesCsv<{ nom: string }>(
      [
        ["nom"],
        ["Alice"],
        [""],
      ],
      (ligne, numeroLigne) => {
        if (!ligne.nom) {
          return { objet: null, erreur: `ligne ${numeroLigne} : nom requis` };
        }
        return { objet: { nom: ligne.nom }, erreur: null };
      },
    );

    expect(rapport.totalLignes).toBe(2);
    expect(rapport.valides).toEqual([{ nom: "Alice" }]);
    expect(rapport.erreurs).toEqual([{ ligne: 3, message: "ligne 3 : nom requis" }]);
  });
});
