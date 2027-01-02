import { describe, it, expect } from "vitest";
import { genererFacturX } from "./facturx";
import { calculerMontantsFacture } from "./facturation";

function donneesTest() {
  const lignes = [
    { libelle: "Adhésion 2026", quantite: 1, prixUnitaireHt: 50 },
  ];
  return {
    numero: "FA-2026-0001",
    estAvoir: false,
    dateEmission: "2026-12-27",
    emetteur: { nom: "MIDAS" },
    destinataire: { nom: "Sponsor & Associés" },
    lignes,
    montants: calculerMontantsFacture(lignes, 20),
    tauxTva: 20,
  };
}

describe("genererFacturX", () => {
  it("produit un XML bien formé avec les montants attendus", () => {
    const xml = genererFacturX(donneesTest());
    expect(xml).toContain("<?xml version=\"1.0\" encoding=\"UTF-8\"?>");
    expect(xml).toContain("<ram:ID>FA-2026-0001</ram:ID>");
    expect(xml).toContain("<ram:TypeCode>380</ram:TypeCode>");
    expect(xml).toContain("<ram:GrandTotalAmount>60.00</ram:GrandTotalAmount>");
    expect(xml).toContain("<udt:DateTimeString format=\"102\">20261227</udt:DateTimeString>");
  });

  it("utilise le code type 381 pour un avoir", () => {
    const xml = genererFacturX({ ...donneesTest(), estAvoir: true });
    expect(xml).toContain("<ram:TypeCode>381</ram:TypeCode>");
  });

  it("échappe les caractères XML spéciaux dans les noms", () => {
    const xml = genererFacturX({
      ...donneesTest(),
      destinataire: { nom: "Bar & Co <Strasbourg>" },
    });
    expect(xml).toContain("Bar &amp; Co &lt;Strasbourg&gt;");
    expect(xml).not.toContain("Bar & Co <Strasbourg>");
  });

  it("génère une ligne par article facturé", () => {
    const donnees = donneesTest();
    donnees.lignes = [
      { libelle: "Billet", quantite: 2, prixUnitaireHt: 15 },
      { libelle: "Boisson", quantite: 1, prixUnitaireHt: 5 },
    ];
    const xml = genererFacturX(donnees);
    expect(xml.match(/<ram:IncludedSupplyChainTradeLineItem>/g)).toHaveLength(2);
  });

  it("génère un bloc ApplicableTradeTax par taux sur une facture multi-taux (PME)", () => {
    const lignes = [
      { libelle: "Restauration", quantite: 1, prixUnitaireHt: 100, tauxTva: 10 },
      { libelle: "Boutique", quantite: 1, prixUnitaireHt: 100, tauxTva: 20 },
    ];
    const donnees = {
      ...donneesTest(),
      lignes,
      montants: calculerMontantsFacture(lignes, 20),
    };
    const xml = genererFacturX(donnees);
    expect(xml.match(/<ram:RateApplicablePercent>10<\/ram:RateApplicablePercent>/g)?.length).toBeGreaterThanOrEqual(1);
    expect(xml.match(/<ram:RateApplicablePercent>20<\/ram:RateApplicablePercent>/g)?.length).toBeGreaterThanOrEqual(1);
    expect(xml).toContain("<ram:BasisAmount>100.00</ram:BasisAmount>");
  });
});
