import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { apposerTampon } from "./tampon-pdf";

// PNG 1x1 transparent minimal, encodé en base64 : suffit à exercer
// l'incrustation pdf-lib sans dépendre d'un vrai fichier.
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

async function pdfDeTest(): Promise<Buffer> {
  const document = await PDFDocument.create();
  document.addPage([200, 200]);
  return Buffer.from(await document.save());
}

describe("apposerTampon", () => {
  it("produit un PDF valide avec le même nombre de pages, cachet seul", async () => {
    const original = await pdfDeTest();
    const resultat = await apposerTampon(original, { cachetPng: PNG_1X1 });
    const relu = await PDFDocument.load(resultat);
    expect(relu.getPageCount()).toBe(1);
  });

  it("produit un PDF valide avec cachet et signature", async () => {
    const original = await pdfDeTest();
    const resultat = await apposerTampon(original, {
      cachetPng: PNG_1X1,
      signaturePng: PNG_1X1,
    });
    const relu = await PDFDocument.load(resultat);
    expect(relu.getPageCount()).toBe(1);
  });
});
