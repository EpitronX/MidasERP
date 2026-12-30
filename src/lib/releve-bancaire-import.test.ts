import { describe, expect, it } from "vitest";
import {
  MAX_LIGNES_RELEVE,
  parserCsv,
  parserCsvAvecRapport,
  parserOfx,
  parserOfxAvecRapport,
  parserReleve,
  parserReleveAvecRapport,
} from "./releve-bancaire-import";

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

  // E4 — dates : la forme seule ne suffit plus, le calendrier réel est
  // validé (rejet des dates inexistantes, y compris hors bissextile).
  it("rejette les dates calendairement invalides (E4)", () => {
    const csv = [
      "date;libelle;montant",
      "31/02/2026;FVRIER IMPOSSIBLE;10",
      "2026-02-31;ISO IMPOSSIBLE;20",
      "31/04/2026;AVRIL 31 JOURS;30",
      "29/02/2026;FVRIER NON BISSEXTILE;40",
      "29/02/2024;FVRIER BISSEXTILE;50",
      "2024-02-29;ISO BISSEXTILE;60",
    ].join("\n");

    const resultat = parserCsvAvecRapport(csv);
    expect(resultat.lignes).toEqual([
      { date: "2024-02-29", libelle: "FVRIER BISSEXTILE", montant: 50 },
      { date: "2024-02-29", libelle: "ISO BISSEXTILE", montant: 60 },
    ]);
    expect(resultat.rejets).toEqual([
      { numero: 2, motif: "date" },
      { numero: 3, motif: "date" },
      { numero: 4, motif: "date" },
      { numero: 5, motif: "date" },
    ]);
  });

  // E5 — RFC 4180 : un séparateur littéral entre guillemets ne doit pas
  // décaler les colonnes (sinon montant lu dans la mauvaise colonne).
  it("gère un délimiteur littéral dans un champ entre guillemets (E5)", () => {
    const csv = [
      "Date;Libellé;Montant",
      '15/03/2026;"VIR SMITH; JOHN";30,00',
      '16/03/2026;"DUPONT, MARIE";-12,50',
    ].join("\n");

    expect(parserCsv(csv)).toEqual([
      { date: "2026-03-15", libelle: "VIR SMITH; JOHN", montant: 30 },
      { date: "2026-03-16", libelle: "DUPONT, MARIE", montant: -12.5 },
    ]);
  });

  it("gère les guillemets doux (\"\" → \") en RFC 4180 (E5)", () => {
    const csv = [
      'date,libelle,montant',
      '2026-03-15,"SAY ""BONJOUR""",30.00',
      '2026-03-16,"UN ""ET"" AUTRE",-5.00',
    ].join("\n");

    expect(parserCsv(csv)).toEqual([
      { date: "2026-03-15", libelle: 'SAY "BONJOUR"', montant: 30 },
      { date: "2026-03-16", libelle: 'UN "ET" AUTRE', montant: -5 },
    ]);
  });

  // C3 — cellule débit/crédit vide : les deux cellules vides (ou une
  // cellule remplie mais illisible) rejettent la ligne, jamais un 0 inventé.
  it("rejette une ligne dont les cellules débit/crédit sont toutes deux vides (C3)", () => {
    const csv = [
      "date,libelle,debit,credit",
      "2026-04-03,LIGNE VIDE,,",
      "2026-04-04,LIGNE DEBIT ILLISIBLE,abc,",
      "2026-04-05,LIGNE VALIDE,,100.00",
    ].join("\n");

    const resultat = parserCsvAvecRapport(csv);
    expect(resultat.lignes).toEqual([
      { date: "2026-04-05", libelle: "LIGNE VALIDE", montant: 100 },
    ]);
    expect(resultat.rejets).toEqual([
      { numero: 2, motif: "montant" },
      { numero: 3, motif: "montant" },
    ]);
    // Garde-fou explicite : aucun montant 0 n'est jamais fabriqué.
    expect(resultat.lignes.some((ligne) => ligne.montant === 0)).toBe(false);
  });

  // C5 — montants non finis : `1e400` → Infinity, texte → NaN : rejetés.
  it("rejette les montants non finis (1e400, NaN, texte)", () => {
    const csv = [
      "date;libelle;montant",
      "2026-01-01;TROP GRAND;1e400",
      "2026-01-02;NAN;NaN",
      "2026-01-03;TEXTE;abc",
      "2026-01-04;INFINITY;Infinity",
      "2026-01-05;VALIDE;12,50",
    ].join("\n");

    const resultat = parserCsvAvecRapport(csv);
    expect(resultat.lignes).toEqual([
      { date: "2026-01-05", libelle: "VALIDE", montant: 12.5 },
    ]);
    expect(resultat.rejets).toEqual([
      { numero: 2, motif: "montant" },
      { numero: 3, motif: "montant" },
      { numero: 4, motif: "montant" },
      { numero: 5, motif: "montant" },
    ]);
  });

  // E3 — plafond de lignes : throw contrôlé en français, pas d'accumulation
  // illimitée en mémoire.
  it("refuse un CSV de plus de 50 000 lignes avec un message contrôlé (E3)", () => {
    const lignes = ["date;libelle;montant"];
    for (let i = 0; i <= MAX_LIGNES_RELEVE; i += 1) {
      lignes.push(`2026-01-01;LIGNE ${i};10`);
    }
    expect(() => parserCsv(lignes.join("\n"))).toThrow(
      `plus de ${MAX_LIGNES_RELEVE} lignes`,
    );

    // À la limite exacte du plafond, l'import passe.
    const auPlafond = ["date;libelle;montant"];
    for (let i = 0; i < MAX_LIGNES_RELEVE; i += 1) {
      auPlafond.push(`2026-01-01;LIGNE ${i};10`);
    }
    expect(parserCsv(auPlafond.join("\n"))).toHaveLength(MAX_LIGNES_RELEVE);
  });

  it("renvoie un rapport de rejets numéroté sur les lignes du fichier (C4)", () => {
    const csv = [
      "date;libelle;montant",
      "2026-01-01;VALIDE;10",
      "",
      "MAUVAISE DATE;LIGNE;10",
      "2026-01-03;;10",
      "2026-01-04;MONTANT ILLISIBLE;abc",
    ].join("\n");

    const resultat = parserReleveAvecRapport(csv, "csv");
    expect(resultat.lignes).toEqual([{ date: "2026-01-01", libelle: "VALIDE", montant: 10 }]);
    // Numéros physiques : la ligne vide (4e du fichier) est sautée mais
    // les rejets portent le numéro de ligne réel.
    expect(resultat.rejets).toEqual([
      { numero: 4, motif: "date" },
      { numero: 5, motif: "libelle" },
      { numero: 6, motif: "montant" },
    ]);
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

  // C5 — OFX incomplet : chaque bloc sans DTPOSTED ni TRNAMT est rejeté
  // avec son motif, les autres transactions passent.
  it("rejette les blocs OFX sans DTPOSTED ni TRNAMT avec un motif (C5)", () => {
    const ofx = `
<OFX>
<BANKTRANLIST>
<STMTTRN>
<TRNAMT>30.00
<NAME>SANS DATE
<STMTTRN>
<DTPOSTED>20260315
<NAME>SANS MONTANT
<STMTTRN>
<DTPOSTED>20260231
<TRNAMT>10.00
<NAME>DATE INEXISTANTE
<STMTTRN>
<DTPOSTED>20260316
<TRNAMT>-12.50
<NAME>VALIDE
</BANKTRANLIST>
</OFX>`;

    const resultat = parserOfxAvecRapport(ofx);
    expect(resultat.lignes).toEqual([
      { date: "2026-03-16", libelle: "VALIDE", montant: -12.5 },
    ]);
    expect(resultat.rejets).toEqual([
      { numero: 1, motif: "date" },
      { numero: 2, motif: "montant" },
      { numero: 3, motif: "date" },
    ]);
  });
});

describe("parserReleve", () => {
  it("choisit le bon parseur selon le format", () => {
    const csv = "date;libelle;montant\n2026-01-01;TEST;10";
    expect(parserReleve(csv, "csv")).toHaveLength(1);
    expect(parserReleve("<STMTTRN></STMTTRN>", "ofx")).toHaveLength(0);
  });

  // C4 : la signature historique reste un tableau (appelant de la route
  // inchangé), la variante « avec rapport » expose les rejets.
  it("parserReleve reste compatible tableau et parserReleveAvecRapport expose les rejets", () => {
    const csv = ["date;libelle;montant", "2026-01-01;OK;10", "MAUVAISE;LIGNE;10"].join("\n");

    expect(parserReleve(csv, "csv")).toEqual([
      { date: "2026-01-01", libelle: "OK", montant: 10 },
    ]);
    const rapport = parserReleveAvecRapport(csv, "csv");
    expect(rapport.lignes).toEqual(parserReleve(csv, "csv"));
    expect(rapport.rejets).toEqual([{ numero: 3, motif: "date" }]);

    const ofx = "<STMTTRN><DTPOSTED>20260315\n<NAME>SANS MONTANT";
    expect(parserReleveAvecRapport(ofx, "ofx")).toEqual({
      lignes: [],
      rejets: [{ numero: 1, motif: "montant" }],
    });
  });
});
