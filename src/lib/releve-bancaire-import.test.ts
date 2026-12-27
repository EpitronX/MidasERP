import { describe, expect, it } from "vitest";
import { parserCsv, parserOfx, parserReleve } from "./releve-bancaire-import";

describe("parserCsv", () => {
  it("lit un CSV avec une colonne montant signée, délimiteur point-virgule", () => {
    const csv = [
      "Date;Libellé;Montant",
      "15/03/2026;VIR ADHESION DUPONT;30,00",
      "16/03/2026;PRLV ASSURANCE;-12,50",
    ].join("\n");

    expect(parserCsv(csv)).toEqual([
      { date: "2026-03-15", libelle: "VIR ADHESION DUPONT", montant: 30 },
      { date: "2026-03-16", libelle: "PRLV ASSURANCE", montant: -12.5 },
    ]);
  });

  it("lit un CSV avec des colonnes débit/crédit séparées, délimiteur virgule", () => {
    const csv = [
      "date,libelle,debit,credit",
      "2026-04-01,DON ASSOCIATION,,100.00",
      "2026-04-02,ACHAT MATERIEL,45.00,",
    ].join("\n");

    expect(parserCsv(csv)).toEqual([
      { date: "2026-04-01", libelle: "DON ASSOCIATION", montant: 100 },
      { date: "2026-04-02", libelle: "ACHAT MATERIEL", montant: -45 },
    ]);
  });

  it("rejette un CSV sans colonnes reconnues", () => {
    expect(() => parserCsv("colonne1;colonne2\nabc;def")).toThrow(
      "Colonnes attendues introuvables",
    );
  });

  it("ignore les lignes sans date ou montant exploitable", () => {
    const csv = ["date;libelle;montant", ";LIGNE INCOMPLETE;10", "2026-01-01;OK;abc"].join("\n");
    expect(parserCsv(csv)).toEqual([]);
  });
});

describe("parserOfx", () => {
  it("extrait les transactions d'un relevé OFX (SGML, balises non fermées)", () => {
    const ofx = `
<OFX>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20260315
<TRNAMT>30.00
<NAME>VIR ADHESION DUPONT
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20260316120000
<TRNAMT>-12.50
<NAME>PRLV ASSURANCE
</BANKTRANLIST>
</OFX>`;

    expect(parserOfx(ofx)).toEqual([
      { date: "2026-03-15", libelle: "VIR ADHESION DUPONT", montant: 30 },
      { date: "2026-03-16", libelle: "PRLV ASSURANCE", montant: -12.5 },
    ]);
  });
});

describe("parserReleve", () => {
  it("choisit le bon parseur selon le format", () => {
    const csv = "date;libelle;montant\n2026-01-01;TEST;10";
    expect(parserReleve(csv, "csv")).toHaveLength(1);
    expect(parserReleve("<STMTTRN></STMTTRN>", "ofx")).toHaveLength(0);
  });
});
