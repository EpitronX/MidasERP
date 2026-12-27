import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import { genererPdfFacturX, NOM_FICHIER_XML_FACTURX } from "./facturx-pdf";
import { calculerMontantsFacture } from "./facturation";

function donneesTest() {
  const lignes = [{ libelle: "Adhésion 2026", quantite: 1, prixUnitaireHt: 50 }];
  return {
    numero: "FA-2026-0001",
    estAvoir: false,
    dateEmission: "2026-12-27",
    emetteur: { nom: "MIDAS" },
    destinataire: { nom: "Sponsor" },
    lignes,
    montants: calculerMontantsFacture(lignes, 20),
    tauxTva: 20,
  };
}

describe("genererPdfFacturX", () => {
  it("produit un PDF valide rechargeable par pdf-lib", async () => {
    const octets = await genererPdfFacturX(donneesTest());
    expect(Buffer.from(octets.slice(0, 5)).toString()).toBe("%PDF-");

    const relu = await PDFDocument.load(octets);
    expect(relu.getPageCount()).toBe(1);
  });

  it("joint le XML Factur-X comme pièce attachée nommée factur-x.xml", async () => {
    const octets = await genererPdfFacturX(donneesTest());
    // pdf-lib n'expose pas de lecture des pièces jointes : on vérifie la
    // présence du nom de fichier et du type de relation AF dans la
    // structure brute (sauvegarde sans compression par flux d'objets pour
    // rester inspectable).
    const pdf = await PDFDocument.load(octets);
    const brut = Buffer.from(
      await pdf.save({ useObjectStreams: false }),
    ).toString("latin1");
    expect(brut).toContain(NOM_FICHIER_XML_FACTURX);
    expect(brut).toContain("/AFRelationship /Data");
  });
});
