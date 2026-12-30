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
    expect(parserCsv('a\n"ligne1\nligne2"')).toEqual([
      ["a"],
      ["ligne1\nligne2"],
    ]);
  });
});

describe("genererCsv", () => {
  it("échappe les champs contenant une virgule", () => {
    expect(genererCsv(["nom"], [["Dupont, Jean"]])).toBe(
      'nom\r\n"Dupont, Jean"\r\n',
    );
  });

  it("neutralise les cellules interprétables comme des formules", () => {
    expect(genererCsv(["nom"], [["=cmd|' /C calc'!A0"]])).toBe(
      "nom\r\n'=cmd|' /C calc'!A0\r\n",
    );
    expect(genererCsv(["valeur"], [["+1+1"]])).toBe("valeur\r\n'+1+1\r\n");
    expect(genererCsv(["valeur"], [["-1+1"]])).toBe("valeur\r\n'-1+1\r\n");
    expect(genererCsv(["valeur"], [["@SUM(A1:A2)"]])).toBe(
      "valeur\r\n'@SUM(A1:A2)\r\n",
    );
  });

  it("neutralise les variantes tabulation/retour chariot et espaces de tête", () => {
    expect(genererCsv(["valeur"], [["\t=1+1"]])).toBe("valeur\r\n'\t=1+1\r\n");
    expect(genererCsv(["valeur"], [["\r=1+1"]])).toBe(
      `valeur\r\n"'\r=1+1"\r\n`,
    );
    expect(genererCsv(["valeur"], [[" =1+1"]])).toBe("valeur\r\n' =1+1\r\n");
  });

  it("neutralise puis cite une formule contenant virgules et guillemets", () => {
    expect(genererCsv(["lien"], [['=HYPERLINK("http://x","y")']])).toBe(
      `lien\r\n"'=HYPERLINK(""http://x"",""y"")"\r\n`,
    );
  });

  it("échappe les guillemets littéraux en les doublant (RFC 4180)", () => {
    expect(genererCsv(["nom"], [['il a dit "oui"']])).toBe(
      'nom\r\n"il a dit ""oui"""\r\n',
    );
  });

  it("échappe un retour chariot isolé dans un champ", () => {
    expect(genererCsv(["nom"], [["a\rb"]])).toBe('nom\r\n"a\rb"\r\n');
  });

  it("protège les en-têtes avec la même règle sans changer leur place", () => {
    expect(genererCsv(["=COLONNE"], [["v"]])).toBe("'=COLONNE\r\nv\r\n");
  });

  it("laisse les cellules sûres inchangées", () => {
    expect(genererCsv(["nom"], [["Alice"]])).toBe("nom\r\nAlice\r\n");
    expect(genererCsv(["nom", "email"], [["Alice", "a@b.fr"]])).toBe(
      "nom,email\r\nAlice,a@b.fr\r\n",
    );
  });
});

describe("validerLignesCsv", () => {
  it("sépare les lignes valides des erreurs sans rien insérer", () => {
    const rapport = validerLignesCsv<{ nom: string }>(
      [["nom"], ["Alice"], [""]],
      (ligne, numeroLigne) => {
        if (!ligne.nom) {
          return { objet: null, erreur: `ligne ${numeroLigne} : nom requis` };
        }
        return { objet: { nom: ligne.nom }, erreur: null };
      },
    );

    expect(rapport.totalLignes).toBe(2);
    expect(rapport.valides).toEqual([{ nom: "Alice" }]);
    expect(rapport.erreurs).toEqual([
      { ligne: 3, message: "ligne 3 : nom requis" },
    ]);
  });
});
