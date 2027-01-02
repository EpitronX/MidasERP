import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { genererFacturePdf } from "./facture-pdf";

describe("genererFacturePdf", () => {
  it("produit un PDF valide d'une page", async () => {
    const pdf = await genererFacturePdf({
      libelleEcheance: "Subvention exemple",
      payeurNom: "Organisme exemple",
      montant: 1234,
      dateEcheance: "2027-03-01",
    });
    const document = await PDFDocument.load(pdf);
    expect(document.getPageCount()).toBe(1);
  });
});
