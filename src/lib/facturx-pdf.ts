import { AFRelationship, PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { LigneFacture, MontantsFacture } from "./facturation";
import { genererFacturX, type DonneesFacturX } from "./facturx";

export const NOM_FICHIER_XML_FACTURX = "factur-x.xml";

export type FacturePourPdf = DonneesFacturX & {
  lignes: LigneFacture[];
  montants: MontantsFacture;
};

// Génère un PDF lisible par un humain (mise en page simple) avec le XML
// Factur-X (CII) joint en pièce attachée, lisible par les logiciels
// comptables compatibles. Ceci rapproche le fichier du standard Factur-X
// sans en certifier la conformité PDF/A-3 complète (profil colorimétrique
// et métadonnées XMP non générés) : à valider avec l'outil officiel
// (FNFE-MPE / Chorus Pro) avant tout envoi en production.
export async function genererPdfFacturX(
  donnees: FacturePourPdf,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4
  const police = await pdf.embedFont(StandardFonts.Helvetica);
  const policeGrasse = await pdf.embedFont(StandardFonts.HelveticaBold);

  let y = 800;
  const ecrire = (
    texte: string,
    taille = 11,
    grasse = false,
    x = 50,
  ) => {
    page.drawText(texte, {
      x,
      y,
      size: taille,
      font: grasse ? policeGrasse : police,
      color: rgb(0, 0, 0),
    });
    y -= taille + 6;
  };

  ecrire(donnees.estAvoir ? "AVOIR" : "FACTURE", 18, true);
  ecrire(donnees.numero, 13, true);
  y -= 6;
  ecrire(`Émis par : ${donnees.emetteur.nom}`);
  ecrire(`Destinataire : ${donnees.destinataire.nom}`);
  ecrire(`Date d'émission : ${donnees.dateEmission}`);
  y -= 10;

  for (const ligne of donnees.lignes) {
    ecrire(
      `${ligne.libelle} — ${ligne.quantite} x ${ligne.prixUnitaireHt.toFixed(2)} € HT`,
      10,
    );
  }

  y -= 10;
  ecrire(`Total HT : ${donnees.montants.montantHt} €`, 11, true);
  if (donnees.mentionLegale) {
    ecrire(donnees.mentionLegale, 10);
  } else if (donnees.montants.ventilationTva.length <= 1) {
    ecrire(`TVA (${donnees.tauxTva} %) : ${donnees.montants.montantTva} €`, 11);
  } else {
    for (const v of donnees.montants.ventilationTva) {
      ecrire(`TVA ${v.taux} % sur ${v.montantHt} € HT : ${v.montantTva} €`, 10);
    }
  }
  ecrire(`Total TTC : ${donnees.montants.montantTtc} €`, 13, true);

  await pdf.attach(
    new TextEncoder().encode(genererFacturX(donnees)),
    NOM_FICHIER_XML_FACTURX,
    {
      mimeType: "application/xml",
      description: "Factur-X CII (profil BASIC WL)",
      afRelationship: AFRelationship.Data,
      creationDate: new Date(),
      modificationDate: new Date(),
    },
  );

  return pdf.save();
}
