import type { LigneFacture, MontantsFacture } from "./facturation";

export type PartiePrenante = {
  nom: string;
};

export type DonneesFacturX = {
  numero: string;
  estAvoir: boolean;
  dateEmission: string; // AAAA-MM-JJ
  devise?: string;
  emetteur: PartiePrenante;
  destinataire: PartiePrenante;
  lignes: LigneFacture[];
  montants: MontantsFacture;
  tauxTva: number;
  // Mention légale à afficher à la place de la TVA (ex. franchise en base,
  // art. 293 B du CGI) : PDF uniquement, n'affecte pas le XML Factur-X.
  mentionLegale?: string;
};

// Code UNTDID 1001 du type de document : 380 = facture commerciale,
// 381 = avoir (note de crédit).
function typeCode(estAvoir: boolean): string {
  return estAvoir ? "381" : "380";
}

function echapperXml(valeur: string): string {
  return valeur
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function dateAuFormatCii(dateIso: string): string {
  // AAAA-MM-JJ -> AAAAMMJJ (udt:DateTimeString format="102", exigé par CII).
  return dateIso.replaceAll("-", "");
}

function genererLigne(ligne: LigneFacture, index: number, tauxTvaDefaut: number) {
  const tauxTva = ligne.tauxTva ?? tauxTvaDefaut;
  const montantLigne = (ligne.quantite * ligne.prixUnitaireHt).toFixed(2);
  return `
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument>
        <ram:LineID>${index + 1}</ram:LineID>
      </ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct>
        <ram:Name>${echapperXml(ligne.libelle)}</ram:Name>
      </ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement>
        <ram:NetPriceProductTradePrice>
          <ram:ChargeAmount>${ligne.prixUnitaireHt.toFixed(2)}</ram:ChargeAmount>
        </ram:NetPriceProductTradePrice>
      </ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery>
        <ram:BilledQuantity unitCode="C62">${ligne.quantite}</ram:BilledQuantity>
      </ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax>
          <ram:TypeCode>VAT</ram:TypeCode>
          <ram:CategoryCode>S</ram:CategoryCode>
          <ram:RateApplicablePercent>${tauxTva}</ram:RateApplicablePercent>
        </ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation>
          <ram:LineTotalAmount>${montantLigne}</ram:LineTotalAmount>
        </ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>`;
}

// Un bloc ApplicableTradeTax par taux effectivement présent sur la
// facture (voir calculerMontantsFacture.ventilationTva) : le cas à un seul
// taux (association, auto-entrepreneur) ne produit qu'un bloc, identique
// au comportement précédent.
function genererVentilationTva(donnees: DonneesFacturX): string {
  return donnees.montants.ventilationTva
    .map(
      (v) => `
      <ram:ApplicableTradeTax>
        <ram:CalculatedAmount>${v.montantTva}</ram:CalculatedAmount>
        <ram:TypeCode>VAT</ram:TypeCode>
        <ram:BasisAmount>${v.montantHt}</ram:BasisAmount>
        <ram:CategoryCode>S</ram:CategoryCode>
        <ram:RateApplicablePercent>${v.taux}</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>`,
    )
    .join("");
}

// Génère le XML CII (Cross Industry Invoice) du profil Factur-X BASIC WL,
// destiné à être intégré en pièce jointe d'un PDF/A-3 (voir
// src/lib/facturx-pdf.ts). Couvre les éléments structurants (en-tête,
// parties, lignes, totaux) exigés par le profil ; la conformité complète
// (ordre exact des éléments, cardinalités additionnelles) n'a pas été
// vérifiée par le validateur officiel Factur-X/Chorus Pro et doit l'être
// avant tout usage en production.
export function genererFacturX(donnees: DonneesFacturX): string {
  const devise = donnees.devise ?? "EUR";
  return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:factur-x.eu:1p0:basicwl</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>${echapperXml(donnees.numero)}</ram:ID>
    <ram:TypeCode>${typeCode(donnees.estAvoir)}</ram:TypeCode>
    <ram:IssueDateTime>
      <udt:DateTimeString format="102">${dateAuFormatCii(donnees.dateEmission)}</udt:DateTimeString>
    </ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>${donnees.lignes
    .map((ligne, index) => genererLigne(ligne, index, donnees.tauxTva))
    .join("")}
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty>
        <ram:Name>${echapperXml(donnees.emetteur.nom)}</ram:Name>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>${echapperXml(donnees.destinataire.nom)}</ram:Name>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery/>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>${devise}</ram:InvoiceCurrencyCode>${genererVentilationTva(donnees)}
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:TaxBasisTotalAmount>${donnees.montants.montantHt}</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="${devise}">${donnees.montants.montantTva}</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>${donnees.montants.montantTtc}</ram:GrandTotalAmount>
        <ram:DuePayableAmount>${donnees.montants.montantTtc}</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;
}
