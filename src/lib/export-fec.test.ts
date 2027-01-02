import { describe, it, expect } from "vitest";
import {
  genererFec,
  montantAbsoluFec,
  normaliserSens,
  dateFec,
  type MouvementExportFec,
  type FactureExportFec,
} from "./export-fec";

function facture(partiel: Partial<FactureExportFec> & { id: string }): FactureExportFec {
  return {
    numero: "FA-2026-0001",
    statut: "validee",
    dateEmission: "2026-03-01",
    montantHt: "100.00",
    montantTva: "20.00",
    montantTtc: "120.00",
    contactNom: "Sponsor SARL",
    ...partiel,
  };
}

function mouvement(
  partiel: Partial<MouvementExportFec> & { id: string },
): MouvementExportFec {
  return {
    date: "2026-01-10",
    poste: "Billetterie",
    sens: "entree",
    montant: "100.00",
    justificatif: null,
    compteNum: "706000",
    compteLib: "Prestations de services",
    compteTresorerieNum: "512000",
    compteTresorerieLib: "Banque",
    journalCode: "BQ",
    journalLib: "Banque",
    pieceDate: null,
    ecritureLib: null,
    ...partiel,
  };
}

describe("normaliserSens", () => {
  it("reconnaît les libellés d'entrée usuels", () => {
    expect(normaliserSens("Entrée")).toBe("entree");
    expect(normaliserSens("recette")).toBe("entree");
  });

  it("reconnaît les libellés de sortie usuels", () => {
    expect(normaliserSens("Sortie")).toBe("sortie");
    expect(normaliserSens("dépense")).toBe("sortie");
  });

  it("renvoie null pour un libellé non reconnu", () => {
    expect(normaliserSens("virement interne")).toBeNull();
  });
});

describe("montantAbsoluFec", () => {
  it("formate avec virgule décimale et deux décimales", () => {
    expect(montantAbsoluFec("100")).toBe("100,00");
    expect(montantAbsoluFec("42.5")).toBe("42,50");
  });

  it("retire le signe pour obtenir une valeur absolue", () => {
    expect(montantAbsoluFec("-15.30")).toBe("15,30");
  });

  it("rejette un montant nul", () => {
    expect(montantAbsoluFec("0")).toBeNull();
    expect(montantAbsoluFec("0.00")).toBeNull();
  });

  it("rejette une valeur non numérique", () => {
    expect(montantAbsoluFec("abc")).toBeNull();
  });
});

describe("dateFec", () => {
  it("retire les tirets", () => {
    expect(dateFec("2026-01-10")).toBe("20260110");
  });
});

describe("genererFec", () => {
  it("produit deux lignes équilibrées par mouvement exportable, plus l'en-tête", () => {
    const resultat = genererFec(
      [
        mouvement({ id: "1", sens: "entree", montant: "100.00" }),
        mouvement({
          id: "2",
          sens: "sortie",
          montant: "40.00",
          compteNum: "606100",
          compteLib: "Achats",
          poste: "Matériel",
        }),
      ],
      { dateCloture: "2026-12-31" },
    );

    const lignes = resultat.contenu.trim().split("\r\n");
    expect(lignes).toHaveLength(1 + 2 * 2);
    expect(lignes[0].split("\t")[0]).toBe("JournalCode");
    expect(resultat.equilibre).toBe(true);
    expect(resultat.totalDebit).toBe("140,00");
    expect(resultat.totalCredit).toBe("140,00");
    expect(resultat.lacunes).toHaveLength(0);
  });

  it("exclut et signale un mouvement sans compte renseigné", () => {
    const resultat = genererFec(
      [mouvement({ id: "1", compteNum: null })],
      { dateCloture: "2026-12-31" },
    );

    expect(resultat.nombreMouvementsExportes).toBe(0);
    expect(resultat.lacunes).toEqual([
      {
        mouvementId: "1",
        date: "2026-01-10",
        poste: "Billetterie",
        motif: "compte_manquant",
      },
    ]);
  });

  it("exclut et signale un mouvement dont le sens n'est pas reconnu", () => {
    const resultat = genererFec(
      [mouvement({ id: "1", sens: "ajustement" })],
      { dateCloture: "2026-12-31" },
    );

    expect(resultat.lacunes[0].motif).toBe("sens_non_reconnu");
  });

  it("exclut et signale un mouvement au montant nul", () => {
    const resultat = genererFec(
      [mouvement({ id: "1", montant: "0" })],
      { dateCloture: "2026-12-31" },
    );

    expect(resultat.lacunes[0].motif).toBe("montant_invalide");
  });

  it("débite le compte métier et crédite la trésorerie pour une sortie", () => {
    const resultat = genererFec(
      [mouvement({ id: "1", sens: "sortie", montant: "25.00" })],
      { dateCloture: "2026-12-31" },
    );
    const [, ligneMetier, ligneTresorerie] = resultat.contenu
      .trim()
      .split("\r\n");
    const champs = (ligne: string) => ligne.split("\t");

    const CompteNum = 4;
    const Debit = 11;
    const Credit = 12;

    expect(champs(ligneMetier)[CompteNum]).toBe("706000");
    expect(champs(ligneMetier)[Debit]).toBe("25,00");
    expect(champs(ligneMetier)[Credit]).toBe("0,00");
    expect(champs(ligneTresorerie)[CompteNum]).toBe("512000");
    expect(champs(ligneTresorerie)[Debit]).toBe("0,00");
    expect(champs(ligneTresorerie)[Credit]).toBe("25,00");
  });

  it("construit le nom de fichier au format SirenFECAAAAMMJJ", () => {
    const resultat = genererFec([], {
      siren: "123456789",
      dateCloture: "2026-12-31",
    });
    expect(resultat.nomFichier).toBe("123456789FEC20261231.txt");
  });

  it("ajoute une écriture équilibrée par facture validée (journal VE)", () => {
    const resultat = genererFec(
      [],
      { dateCloture: "2026-12-31" },
      [facture({ id: "f1" })],
    );
    expect(resultat.nombreMouvementsExportes).toBe(1);
    expect(resultat.totalDebit).toBe("120,00");
    expect(resultat.totalCredit).toBe("120,00");
    expect(resultat.equilibre).toBe(true);
    expect(resultat.contenu).toContain("706000");
    expect(resultat.contenu).toContain("445710");
    expect(resultat.contenu).toContain("FA-2026-0001");
  });

  it("inverse débit/crédit pour un avoir, reste équilibré", () => {
    const resultat = genererFec(
      [],
      { dateCloture: "2026-12-31" },
      [facture({ id: "f1", statut: "avoir", numero: "AV-2026-0001" })],
    );
    expect(resultat.equilibre).toBe(true);
    expect(resultat.totalDebit).toBe("120,00");
  });

  it("omet la ligne TVA collectée quand la TVA est nulle (franchise en base)", () => {
    const resultat = genererFec(
      [],
      { dateCloture: "2026-12-31" },
      [
        facture({
          id: "f1",
          montantHt: "100.00",
          montantTva: "0.00",
          montantTtc: "100.00",
        }),
      ],
    );
    expect(resultat.contenu).not.toContain("445710");
    expect(resultat.equilibre).toBe(true);
  });
});
