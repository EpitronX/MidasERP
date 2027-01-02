import { PDFDocument } from "pdf-lib";

// Marge depuis les bords, et hauteur cible des images apposées (en points
// PDF, 1 pt = 1/72 pouce) : valeurs fixes, pas de réglage de position pour
// rester "en 1 clic" (voir la demande : Stamp & Sign).
const MARGE = 36;
const HAUTEUR_CACHET = 80;
const HAUTEUR_SIGNATURE = 50;

// Appose le cachet (bas droit) et/ou la signature (bas gauche) de
// l'organisation sur la dernière page d'un PDF existant, et renvoie un
// nouveau PDF : ne modifie jamais le fichier d'origine (voir
// POST /api/documents/[id]/tampon, qui enregistre ce résultat comme un
// document distinct). Au moins une image doit être fournie.
export async function apposerTampon(
  pdfOriginal: Buffer,
  images: { cachetPng?: Buffer | null; signaturePng?: Buffer | null },
): Promise<Buffer> {
  const document = await PDFDocument.load(pdfOriginal);
  const pages = document.getPages();
  if (pages.length === 0) {
    throw new Error("Le PDF ne contient aucune page");
  }
  const derniere = pages[pages.length - 1];
  const { width } = derniere.getSize();

  if (images.cachetPng) {
    const image = await document.embedPng(images.cachetPng);
    const ratio = image.width / image.height;
    const hauteur = HAUTEUR_CACHET;
    const largeur = hauteur * ratio;
    derniere.drawImage(image, {
      x: width - largeur - MARGE,
      y: MARGE,
      width: largeur,
      height: hauteur,
    });
  }

  if (images.signaturePng) {
    const image = await document.embedPng(images.signaturePng);
    const ratio = image.width / image.height;
    const hauteur = HAUTEUR_SIGNATURE;
    const largeur = hauteur * ratio;
    derniere.drawImage(image, {
      x: MARGE,
      y: MARGE,
      width: largeur,
      height: hauteur,
    });
  }

  return Buffer.from(await document.save());
}
