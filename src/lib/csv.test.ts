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

  it("retourne vide pour une entrée vide ou une ligne vide unique", () => {
    expect(parserCsv("")).toEqual([]);
    expect(parserCsv("\n")).toEqual([]);
  });

  it("normalise CRLF et CR isolé", () => {
    expect(parserCsv("a,b\r\n1,2\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(parserCsv("a,b\r1,2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("gère un champ cité non fermé en fin de fichier (parse best-effort)", () => {
    expect(parserCsv('a,b\n"ouvert,ferme')).toEqual([
      ["a", "b"],
      ["ouvert,ferme"],
    ]);
  });

  it("préserve les champs vides et une colonne finale manquante", () => {
    expect(parserCsv("a,b,c\n1,,3\n4")).toEqual([
      ["a", "b", "c"],
      ["1", "", "3"],
      ["4"],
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

  it("sérialise null/undefined/nombres/booléens et champs vides", () => {
    expect(genererCsv(["a", "b", "c", "d", "e"], [[null, undefined, 42, false, ""]])).toBe(
      "a,b,c,d,e\r\n,,42,false,\r\n",
    );
  });

  it("conserve une ligne vide de données comme ligne CSV vide", () => {
    expect(genererCsv(["a", "b"], [[]])).toBe("a,b\r\n\r\n");
  });

  it("round-trip sur des cas limites (guillemets, virgules, retours ligne, formule)", () => {
    const entetes = ["nom", "note"];
    const lignes = [
      ['Dupont, "Jean"', "ligne1\nligne2"],
      ["=SUM(A1:A2)", "valeur;safe"],
      ["", "simple"],
    ];
    const csv = genererCsv(entetes, lignes);
    const parse = parserCsv(csv);
    expect(parse[0]).toEqual(entetes);
    // La formule est neutralisée par une apostrophe à l'écriture (comportement voulu).
    expect(parse[1]).toEqual(['Dupont, "Jean"', "ligne1\nligne2"]);
    expect(parse[2]).toEqual(["'=SUM(A1:A2)", "valeur;safe"]);
    expect(parse[3]).toEqual(["", "simple"]);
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

  it("retourne un rapport vide quand il n'y a aucune ligne", () => {
    expect(validerLignesCsv([], () => ({ objet: { x: 1 }, erreur: null }))).toEqual({
      totalLignes: 0,
      valides: [],
      erreurs: [],
    });
  });

  it("trim les entêtes/valeurs et mappe les colonnes manquantes à chaîne vide", () => {
    const rapport = validerLignesCsv<{ nom: string; age: string }>(
      [[" nom ", "age"], ["  Alice  ", " 30 "], ["Bob"]],
      (ligne) => ({ objet: { nom: ligne.nom, age: ligne.age }, erreur: null }),
    );

    expect(rapport.erreurs).toEqual([]);
    expect(rapport.valides).toEqual([
      { nom: "Alice", age: "30" },
      { nom: "Bob", age: "" },
    ]);
  });

  it("ignore une ligne sans objet ni erreur (contrat défensif)", () => {
    const rapport = validerLignesCsv<{ nom: string }>(
      [["nom"], ["skip"], ["ok"]],
      (ligne) => {
        if (ligne.nom === "skip") return { objet: null, erreur: null };
        return { objet: { nom: ligne.nom }, erreur: null };
      },
    );

    expect(rapport.totalLignes).toBe(2);
    expect(rapport.valides).toEqual([{ nom: "ok" }]);
    expect(rapport.erreurs).toEqual([]);
  });
});
