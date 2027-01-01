/**
 * Générateurs XML SEPA / Factur-X (ISO 20022 + CII). Aucune dépendance externe.
 * ADR : embarquement PDF/A-3 Factur-X nécessite une lib PDF (ex. pdf-lib) -> hors périmètre.
 */

/** Virement groupé SEPA (pain.001.001.03). */
export interface VirementSepa {
  id: string;
  dateExecution: string; // AAAA-MM-JJ
  debiteur: { nom: string; iban: string; bic?: string };
  crediteurs: Array<{ nom: string; iban: string; bic?: string; montant: number; reference: string; motif: string }>; // montant en centimes
}

/** Prélèvement SEPA (pain.008.001.02). */
export interface PrelevementSepa {
  id: string;
  dateExecution: string; // AAAA-MM-JJ
  crediteur: { nom: string; iban: string; bic?: string; identifiantCreancier: string }; // ICS FR...
  debiteurs: Array<{
    nom: string; iban: string; bic?: string; mandatId: string; // RUM
    dateSignatureMandat: string; montant: number; reference: string; motif: string; // montant en centimes
  }>;
}

/** Données minimales facture / client pour Factur-X (CII). */
export interface FactureFacturX {
  numero: string;
  dateEmission: string; // AAAA-MM-JJ
  devise?: string;
  lignes: Array<{ designation: string; quantite: number; prixUnitaireCents: number; tvaTaux: number }>; // TVA en %
}
export interface ClientFacturation { nom: string; siret: string; adresse?: string; codePostal?: string; ville?: string; }

const IBAN_RE = /^[A-Z]{2}\d{2}[A-Z0-9]{4,30}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Échappe le texte pour insertion sûre dans du XML. */
function echapperXml(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
/** Convertit des centimes en euros avec 2 décimales ("1234" -> "12.34"). */
function montantEuros(centimes: number): string {
  if (!Number.isInteger(centimes) || centimes < 0) throw new Error(`Montant invalide (centimes entiers >= 0) : ${centimes}`);
  return (centimes / 100).toFixed(2);
}
function validerIban(iban: string, libelle: string): string {
  const n = iban.replace(/\s+/g, "").toUpperCase();
  if (!IBAN_RE.test(n)) throw new Error(`IBAN invalide (${libelle}) : ${iban}`);
  return n;
}
function validerDate(date: string, libelle: string): string {
  if (!DATE_RE.test(date)) throw new Error(`Date invalide (${libelle}, AAAA-MM-JJ) : ${date}`);
  return date;
}
function agentBic(bic: string | undefined): string {
  if (!bic) return "<FinInstnId><Othr><Id>NOTPROVIDED</Id></Othr></FinInstnId>";
  return `<FinInstnId><BIC>${echapperXml(bic.trim().toUpperCase())}</BIC></FinInstnId>`;
}

/** Génère un XML pain.001.001.03 (virement SEPA groupé). */
export function genererPain001(v: VirementSepa): string {
  if (v.crediteurs.length === 0) throw new Error("Au moins un créditeur est requis");
  const dateExec = validerDate(v.dateExecution, "dateExecution");
  const ibanDeb = validerIban(v.debiteur.iban, "débiteur");
  const ctrl = v.crediteurs.reduce((s, c) => s + c.montant, 0);
  const nb = String(v.crediteurs.length);
  const creDtTm = new Date().toISOString().replace(/\.\d{3}Z$/, "");
  const txs = v.crediteurs.map((c, i) => {
    const iban = validerIban(c.iban, `créditeur[${i}]`);
    return `<CdtTrfTxInf><PmtId><EndToEndId>${echapperXml(c.reference || `${v.id}-${i + 1}`)}</EndToEndId></PmtId>` +
      `<Amt><InstdAmt Ccy="EUR">${montantEuros(c.montant)}</InstdAmt></Amt>` +
      `<CdtrAgt>${agentBic(c.bic)}</CdtrAgt><Cdtr><Nm>${echapperXml(c.nom)}</Nm></Cdtr>` +
      `<CdtrAcct><Id><IBAN>${iban}</IBAN></Id></CdtrAcct>` +
      `<RmtInf><Ustrd>${echapperXml(c.motif)}</Ustrd></RmtInf></CdtTrfTxInf>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>` +
    `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.03" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
    `<CstmrCdtTrfInitn><GrpHdr><MsgId>${echapperXml(v.id)}</MsgId><CreDtTm>${creDtTm}</CreDtTm>` +
    `<NbOfTxs>${nb}</NbOfTxs><CtrlSum>${montantEuros(ctrl)}</CtrlSum><InitgPty><Nm>${echapperXml(v.debiteur.nom)}</Nm></InitgPty></GrpHdr>` +
    `<PmtInf><PmtInfId>${echapperXml(v.id)}-1</PmtInfId><PmtMtd>TRF</PmtMtd><NbOfTxs>${nb}</NbOfTxs><CtrlSum>${montantEuros(ctrl)}</CtrlSum>` +
    `<PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl></PmtTpInf><ReqdExctnDt>${dateExec}</ReqdExctnDt>` +
    `<Dbtr><Nm>${echapperXml(v.debiteur.nom)}</Nm></Dbtr><DbtrAcct><Id><IBAN>${ibanDeb}</IBAN></Id></DbtrAcct>` +
    `<DbtrAgt>${agentBic(v.debiteur.bic)}</DbtrAgt><ChrgBr>SLEV</ChrgBr>${txs}</PmtInf></CstmrCdtTrfInitn></Document>`;
}

/** Génère un XML pain.008.001.02 (prélèvement SEPA). */
export function genererPain008(p: PrelevementSepa): string {
  if (p.debiteurs.length === 0) throw new Error("Au moins un débiteur est requis");
  const dateExec = validerDate(p.dateExecution, "dateExecution");
  const ibanCre = validerIban(p.crediteur.iban, "créancier");
  const ics = p.crediteur.identifiantCreancier.trim();
  if (!ics) throw new Error("identifiantCreancier (ICS) requis");
  const ctrl = p.debiteurs.reduce((s, d) => s + d.montant, 0);
  const nb = String(p.debiteurs.length);
  const creDtTm = new Date().toISOString().replace(/\.\d{3}Z$/, "");
  const txs = p.debiteurs.map((d, i) => {
    const iban = validerIban(d.iban, `débiteur[${i}]`);
    const dtSig = validerDate(d.dateSignatureMandat, `dateSignatureMandat[${i}]`);
    return `<DrctDbtTxInf><PmtId><EndToEndId>${echapperXml(d.reference || `${p.id}-${i + 1}`)}</EndToEndId></PmtId>` +
      `<InstdAmt Ccy="EUR">${montantEuros(d.montant)}</InstdAmt>` +
      `<DrctDbtTx><MndtRltdInf><MndtId>${echapperXml(d.mandatId)}</MndtId><DtOfSgntr>${dtSig}</DtOfSgntr></MndtRltdInf></DrctDbtTx>` +
      `<DbtrAgt>${agentBic(d.bic)}</DbtrAgt><Dbtr><Nm>${echapperXml(d.nom)}</Nm></Dbtr>` +
      `<DbtrAcct><Id><IBAN>${iban}</IBAN></Id></DbtrAcct><RmtInf><Ustrd>${echapperXml(d.motif)}</Ustrd></RmtInf></DrctDbtTxInf>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>` +
    `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.008.001.02" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
    `<CstmrDrctDbtInitn><GrpHdr><MsgId>${echapperXml(p.id)}</MsgId><CreDtTm>${creDtTm}</CreDtTm>` +
    `<NbOfTxs>${nb}</NbOfTxs><CtrlSum>${montantEuros(ctrl)}</CtrlSum><InitgPty><Nm>${echapperXml(p.crediteur.nom)}</Nm></InitgPty></GrpHdr>` +
    `<PmtInf><PmtInfId>${echapperXml(p.id)}-1</PmtInfId><PmtMtd>DD</PmtMtd><NbOfTxs>${nb}</NbOfTxs><CtrlSum>${montantEuros(ctrl)}</CtrlSum>` +
    `<PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl><LclInstrm><Cd>CORE</Cd></LclInstrm><SeqTp>FRST</SeqTp></PmtTpInf>` +
    `<ReqdColltnDt>${dateExec}</ReqdColltnDt><Cdtr><Nm>${echapperXml(p.crediteur.nom)}</Nm></Cdtr>` +
    `<CdtrAcct><Id><IBAN>${ibanCre}</IBAN></Id></CdtrAcct><CdtrAgt>${agentBic(p.crediteur.bic)}</CdtrAgt><ChrgBr>SLEV</ChrgBr>` +
    `<CdtrSchmeId><Id><PrvtId><Othr><Id>${echapperXml(ics)}</Id><SchmeNm><Prtry>SEPA</Prtry></SchmeNm></Othr></PrvtId></Id></CdtrSchmeId>` +
    `${txs}</PmtInf></CstmrDrctDbtInitn></Document>`;
}

/** Génère un XML Factur-X minimal (profil MINIMUM, CII D16B) pour Chorus Pro. */
export function genererFacturXCii(facture: FactureFacturX, vendeur: ClientFacturation, acheteur: ClientFacturation): string {
  const devise = facture.devise ?? "EUR";
  const date = validerDate(facture.dateEmission, "dateEmission").replace(/-/g, "");
  const totalHt = facture.lignes.reduce((s, l) => s + l.quantite * l.prixUnitaireCents, 0);
  const totalTva = facture.lignes.reduce((s, l) => s + Math.round(l.quantite * l.prixUnitaireCents * (l.tvaTaux / 100)), 0);
  const ttc = totalHt + totalTva;
  const adr = (c: ClientFacturation): string =>
    `<ram:PostalTradeAddress>${c.codePostal ? `<ram:PostcodeCode>${echapperXml(c.codePostal)}</ram:PostcodeCode>` : ""}` +
    `${c.adresse ? `<ram:LineOne>${echapperXml(c.adresse)}</ram:LineOne>` : ""}` +
    `${c.ville ? `<ram:CityName>${echapperXml(c.ville)}</ram:CityName>` : ""}<ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>`;
  const party = (tag: string, c: ClientFacturation): string =>
    `<ram:${tag}><ram:Name>${echapperXml(c.nom)}</ram:Name>${adr(c)}` +
    `<ram:SpecifiedLegalOrganization><ram:ID schemeID="0002">${echapperXml(c.siret)}</ram:ID></ram:SpecifiedLegalOrganization></ram:${tag}>`;
  return `<?xml version="1.0" encoding="UTF-8"?>` +
    `<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"` +
    ` xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"` +
    ` xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">` +
    `<rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter>` +
    `<ram:ID>urn:factur-x.eu:1p0:minimum</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>` +
    `<rsm:ExchangedDocument><ram:ID>${echapperXml(facture.numero)}</ram:ID><ram:TypeCode>380</ram:TypeCode>` +
    `<ram:IssueDateTime><udt:DateTimeString format="102">${date}</udt:DateTimeString></ram:IssueDateTime></rsm:ExchangedDocument>` +
    `<rsm:SupplyChainTradeTransaction><ram:ApplicableHeaderTradeAgreement>${party("SellerTradeParty", vendeur)}${party("BuyerTradeParty", acheteur)}` +
    `</ram:ApplicableHeaderTradeAgreement><ram:ApplicableHeaderTradeDelivery/>` +
    `<ram:ApplicableHeaderTradeSettlement><ram:InvoiceCurrencyCode>${echapperXml(devise)}</ram:InvoiceCurrencyCode>` +
    `<ram:SpecifiedTradeSettlementHeaderMonetarySummation>` +
    `<ram:TaxBasisTotalAmount>${montantEuros(totalHt)}</ram:TaxBasisTotalAmount>` +
    `<ram:TaxTotalAmount currencyID="${echapperXml(devise)}">${montantEuros(totalTva)}</ram:TaxTotalAmount>` +
    `<ram:GrandTotalAmount>${montantEuros(ttc)}</ram:GrandTotalAmount>` +
    `<ram:DuePayableAmount>${montantEuros(ttc)}</ram:DuePayableAmount>` +
    `</ram:SpecifiedTradeSettlementHeaderMonetarySummation></ram:ApplicableHeaderTradeSettlement>` +
    `</rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>`;
}
