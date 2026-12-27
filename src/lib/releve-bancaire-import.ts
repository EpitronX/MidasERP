// Import manuel de relevés bancaires (CSV ou OFX), décision prise en
// thread : pas d'agrégation DSP2 payante au démarrage, l'association
// dépose elle-même l'export téléchargé depuis sa banque en ligne.
//
// CSV : format libre (chaque banque a le sien), reconnu par en-têtes.
// Colonnes attendues (insensibles à la casse et aux accents) : une colonne
// date ("date"), une colonne libellé ("libelle"/"libellé"/"description") et
// soit une colonne "montant" signée, soit deux colonnes "debit"/"credit".
// Délimiteur ";" ou "," détecté automatiquement sur la ligne d'en-tête.
//
// OFX : format SGML (OFX 1.x, le plus répandu chez les banques
// françaises), balises non obligatoirement fermées. On extrait chaque
// bloc <STMTTRN> par une regex plutôt qu'un vrai parseur XML.

export interface LigneReleveBrute {
  // AAAA-MM-JJ
  date: string;
  libelle: string;
  // Positif = encaissement (crédit), négatif = débit. Seuls les montants
  // positifs intéressent le rapprochement (factures/cotisations/dons
  // encaissés), les débits sont importés mais jamais proposés au
  // rapprochement.
  montant: number;
}

function normaliserEnTete(valeur: string): string {
  return valeur
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function parserMontant(valeur: string): number | null {
  const nettoye = valeur.trim().replace(/\s/g, "").replace(",", ".");
  if (!nettoye) return null;
  const nombre = Number(nettoye);
  return Number.isFinite(nombre) ? nombre : null;
}

// Accepte JJ/MM/AAAA, JJ-MM-AAAA ou déjà AAAA-MM-JJ.
function parserDate(valeur: string): string | null {
  const texte = valeur.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(texte)) return texte;

  const correspondance = texte.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (correspondance) {
    const [, jour, mois, annee] = correspondance;
    return `${annee}-${mois}-${jour}`;
  }
  return null;
}

function diviserLigneCsv(ligne: string, delimiteur: string): string[] {
  return ligne.split(delimiteur).map((champ) => champ.trim().replace(/^"|"$/g, ""));
}

export function parserCsv(contenu: string): LigneReleveBrute[] {
  const lignes = contenu.split(/\r?\n/).filter((ligne) => ligne.trim() !== "");
  if (lignes.length < 2) return [];

  const ligneEntete = lignes[0];
  const delimiteur = ligneEntete.includes(";") ? ";" : ",";
  const entetes = diviserLigneCsv(ligneEntete, delimiteur).map(normaliserEnTete);

  const indexDate = entetes.findIndex((e) => e === "date");
  const indexLibelle = entetes.findIndex((e) =>
    ["libelle", "description", "intitule", "operation"].includes(e),
  );
  const indexMontant = entetes.findIndex((e) => e === "montant");
  const indexDebit = entetes.findIndex((e) => e === "debit");
  const indexCredit = entetes.findIndex((e) => e === "credit");

  if (indexDate === -1 || indexLibelle === -1) {
    throw new Error(
      "Colonnes attendues introuvables dans l'en-tête CSV (date, libellé, montant ou débit/crédit).",
    );
  }
  if (indexMontant === -1 && (indexDebit === -1 || indexCredit === -1)) {
    throw new Error(
      "Colonnes attendues introuvables dans l'en-tête CSV (date, libellé, montant ou débit/crédit).",
    );
  }

  const resultat: LigneReleveBrute[] = [];
  for (const ligne of lignes.slice(1)) {
    const champs = diviserLigneCsv(ligne, delimiteur);
    const date = parserDate(champs[indexDate] ?? "");
    const libelle = champs[indexLibelle] ?? "";
    if (!date || !libelle) continue;

    let montant: number | null;
    if (indexMontant !== -1) {
      montant = parserMontant(champs[indexMontant] ?? "");
    } else {
      const debit = parserMontant(champs[indexDebit] ?? "") ?? 0;
      const credit = parserMontant(champs[indexCredit] ?? "") ?? 0;
      montant = credit - Math.abs(debit);
    }
    if (montant === null) continue;

    resultat.push({ date, libelle, montant });
  }
  return resultat;
}

function formaterDateOfx(brut: string): string | null {
  const correspondance = brut.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!correspondance) return null;
  const [, annee, mois, jour] = correspondance;
  return `${annee}-${mois}-${jour}`;
}

export function parserOfx(contenu: string): LigneReleveBrute[] {
  const blocs = contenu.match(/<STMTTRN>[\s\S]*?(?=<STMTTRN>|<\/BANKTRANLIST>|$)/g) ?? [];

  const resultat: LigneReleveBrute[] = [];
  for (const bloc of blocs) {
    const dateBrute = bloc.match(/<DTPOSTED>([^\s<]+)/)?.[1];
    const montantBrut = bloc.match(/<TRNAMT>([^\s<]+)/)?.[1];
    const libelle =
      bloc.match(/<NAME>([^\n<]+)/)?.[1] ?? bloc.match(/<MEMO>([^\n<]+)/)?.[1] ?? "";

    if (!dateBrute || !montantBrut) continue;
    const date = formaterDateOfx(dateBrute);
    const montant = parserMontant(montantBrut);
    if (!date || montant === null) continue;

    resultat.push({ date, libelle: libelle.trim(), montant });
  }
  return resultat;
}

export function parserReleve(
  contenu: string,
  format: "csv" | "ofx",
): LigneReleveBrute[] {
  return format === "ofx" ? parserOfx(contenu) : parserCsv(contenu);
}
