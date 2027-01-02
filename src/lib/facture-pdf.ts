import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

// Génère une facture minimale (texte seul) pour un payeur, dans le cadre
// d'une répartition d'échéance entre plusieurs financeurs (Split Billing).
// Ne remplace pas un vrai modèle de facturation : sert de pièce jointe
// traçable à la répartition, archivée comme document (voir
// POST /api/echeances/[id]/repartir).
export async function genererFacturePdf(donnees: {
  libelleEcheance: string;
  payeurNom: string;
  montant: number;
  dateEcheance: string;
}): Promise<Buffer> {
  const document = await PDFDocument.create();
  const page = document.addPage([595, 842]); // A4
  const police = await document.embedFont(StandardFonts.Helvetica);
  const policeGras = await document.embedFont(StandardFonts.HelveticaBold);

  let y = 780;
  // toLocaleString("fr-FR") insère des espaces fines insécables (U+202F)
  // que la police Helvetica standard (WinAnsi) ne sait pas encoder.
  const ecrire = (texteBrut: string, taille = 12, grasse = false) => {
    const texte = texteBrut.replace(/[\u202f\u00a0]/g, " ");
    page.drawText(texte, {
      x: 50,
      y,
      size: taille,
      font: grasse ? policeGras : police,
      color: rgb(0.1, 0.1, 0.1),
    });
    y -= taille + 10;
  };

  ecrire("Facture", 20, true);
  ecrire(`Échéance : ${donnees.libelleEcheance}`);
  ecrire(`Date d'échéance : ${donnees.dateEcheance}`);
  ecrire(`Payeur : ${donnees.payeurNom}`);
  ecrire(`Montant dû : ${Math.round(donnees.montant).toLocaleString("fr-FR")} €`, 14, true);

  return Buffer.from(await document.save());
}
