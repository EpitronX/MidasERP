// Import manuel de relevés bancaires (CSV ou OFX), décision prise en
// thread : pas d'agrégation DSP2 payante au démarrage, l'association
// dépose elle-même l'export téléchargé depuis sa banque en ligne.
//
// CSV : format libre (chaque banque a le sien), reconnu par en-têtes.
// Colonnes attendues (insensibles à la casse et aux accents) : une colonne
// date ("date"), une colonne libellé ("libelle"/"libellé"/"description") et
// soit une colonne "montant" signée, soit deux colonnes "debit"/"credit".
// Délimiteur ";" ou "," détecté automatiquement sur la ligne d'en-tête.
// Découpage conforme RFC 4180 : champ entre guillemets, séparateur
// littéral dans un champ entre guillemets, guillemet doublé ("").
//
// OFX : format SGML (OFX 1.x, le plus répandu chez les banques
// françaises), balises non obligatoirement fermées. On extrait chaque
// bloc <STMTTRN> par une regex plutôt qu'un vrai parseur XML.
//
// Robustesse (audits E3/E4/E5 + C3/C4, GO COORD1 vague 5) :
// - E3 : plafond de lignes explicite (`MAX_LIGNES_RELEVE`) → throw contrôlé,
//   intercepté par la route en 400 ;
// - E4 : les dates sont validées sur le calendrier réel (rejet de
//   `2026-02-31`, `31/04/2026`, `29/02/2026`…), plus de rejet d'import
//   complet par erreur Postgres `22007` ;
// - E5 : découpage CSV RFC 4180 (voir `diviserLigneCsv`) ;
// - C3 : une ligne dont les cellules débit/crédit sont toutes deux vides
//   (ou illisibles) est rejetée — jamais de montant `0` inventé ;
// - C4 : les lignes rejetées sont comptées et motivées (`ResultatReleve`)
//   pour que l'appelant puisse les afficher.

// Plafond de lignes de données (hors en-tête CSV) : 5 Mo de CSV peuvent
// contenir des centaines de milliers de lignes ; au-delà, on refuse
// explicitement plutôt que d'accumuler en mémoire une transaction
// géante (audit E3).
export const MAX_LIGNES_RELEVE = 50_000;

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

// Motif simple de rejet d'une ligne, suffisant pour un affichage
// « N lignes ignorées (dates invalides, montants illisibles…) » côté UI.
export type MotifRejetLigne = "date" | "libelle" | "montant";

export interface RejetLigne {
  // CSV : numéro de ligne physique dans le fichier (en-tête inclus,
  // les lignes vides gardent leur numéro ; base 1). OFX : rang du
  // bloc <STMTTRN> (base 1).
  numero: number;
  motif: MotifRejetLigne;
}

// C4 : rapport de parsing traçable. Les signatures historiques
// (`parserCsv`, `parserOfx`, `parserReleve` → `LigneReleveBrute[]`) sont
// conservées telles quelles pour ne pas casser l'appelant unique
// (`src/app/api/releves-bancaires/import/route.ts`, hors périmètre de ce
// GO) : il pourra basculer sur `parserReleveAvecRapport` sans changer la
// sémantique des lignes valides.
export interface ResultatReleve {
  lignes: LigneReleveBrute[];
  rejets: RejetLigne[];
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
  // `Number.isFinite` écarte aussi `1e400` (→ Infinity) et `NaN` :
  // un montant non fini n'est jamais inséré (audit C5).
  return Number.isFinite(nombre) ? nombre : null;
}

// Valide une date sur le calendrier réel (année, mois, jour) et renvoie
// l'ISO `AAAA-MM-JJ` normalisé, ou `null` si la date n'existe pas
// (31/02, 31/04, 29/02 hors bissextile…). `Date.UTC` normalise les
// débordements : comparer le résultat round-trip suffit à les détecter.
function validerDate(annee: number, mois: number, jour: number): string | null {
  if (!Number.isInteger(annee) || !Number.isInteger(mois) || !Number.isInteger(jour)) return null;
  if (mois < 1 || mois > 12 || jour < 1 || jour > 31) return null;
  const date = new Date(Date.UTC(annee, mois - 1, jour));
  if (
    date.getUTCFullYear() !== annee ||
    date.getUTCMonth() !== mois - 1 ||
    date.getUTCDate() !== jour
  ) {
    return null;
  }
  const sur2 = (n: number) => String(n).padStart(2, "0");
  return `${annee}-${sur2(mois)}-${sur2(jour)}`;
}

// Accepte JJ/MM/AAAA, JJ-MM-AAAA ou déjà AAAA-MM-JJ. Valide le calendrier
// réel (audit E4 : `2026-02-31` ou `31/04/2026` → `null` → ligne rejetée,
// plus jamais d'erreur Postgres `22007` bloquant tout l'import).
function parserDate(valeur: string): string | null {
  const texte = valeur.trim();

  const iso = texte.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const [, annee, mois, jour] = iso;
    return validerDate(Number(annee), Number(mois), Number(jour));
  }

  const correspondance = texte.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (correspondance) {
    const [, jour, mois, annee] = correspondance;
    return validerDate(Number(annee), Number(mois), Number(jour));
  }
  return null;
}

// Découpage d'une ligne CSV conforme RFC 4180 (audit E5) :
// - un champ peut être entre guillemets et contenir le séparateur
//   (`"Smith; John"` ne décale plus les colonnes) ;
// - un guillemet littéral est doublé (`"SAY ""BONJOUR"""` → `SAY "BONJOUR"`) ;
// - les guillemets ne sont significatif qu'en début de champ ; le
//   contenu entre guillemets est conservé tel quel, les autres champs
//   sont trimés (comportement historique conservé).
function diviserLigneCsv(ligne: string, delimiteur: string): string[] {
  const champs: string[] = [];
  let champ = "";
  let dansGuillemets = false;
  let champEntreGuillemets = false;
  // Aucun caractère significatif rencontré depuis le début du champ :
  // un guillemet n'ouvre un champ entre guillemets qu'à cette position.
  let debutChamp = true;

  for (let i = 0; i < ligne.length; i += 1) {
    const c = ligne[i];

    if (dansGuillemets) {
      if (c === '"') {
        if (ligne[i + 1] === '"') {
          champ += '"'; // guillemet doux ("" → ")
          i += 1;
        } else {
          dansGuillemets = false;
        }
      } else {
        champ += c;
      }
      continue;
    }

    if (c === '"' && debutChamp) {
      dansGuillemets = true;
      champEntreGuillemets = true;
      debutChamp = false;
      champ = ""; // les espaces avant l'ouverture ne font pas partie du champ
      continue;
    }

    if (c === delimiteur) {
      champs.push(champEntreGuillemets ? champ : champ.trim());
      champ = "";
      champEntreGuillemets = false;
      debutChamp = true;
      continue;
    }

    if (c !== " " && c !== "\t") debutChamp = false;
    champ += c;
  }

  champs.push(champEntreGuillemets ? champ : champ.trim());
  return champs;
}

// Détection du délimiteur sur la ligne d'en-tête, en ignorant les
// séparateurs littéraux contenus dans un champ entre guillemets
// (sinon un en-tête du type `date,libellé,"réf;interne"` serait lu
// en `;`). Le point-virgule reste prioritaire (convention FR).
function detecterDelimiteur(ligneEntete: string): string {
  let dansGuillemets = false;
  let nombresPointVirgules = 0;
  for (let i = 0; i < ligneEntete.length; i += 1) {
    const c = ligneEntete[i];
    if (c === '"') {
      if (dansGuillemets && ligneEntete[i + 1] === '"') {
        i += 1;
        continue;
      }
      dansGuillemets = !dansGuillemets;
    } else if (!dansGuillemets && c === ";") {
      nombresPointVirgules += 1;
    }
  }
  return nombresPointVirgules > 0 ? ";" : ",";
}

function parserCsvAvecRapport(contenu: string): ResultatReleve {
  const lignesBrutes = contenu.split(/\r?\n/);
  // Numérotation physique : on garde le numéro de ligne du fichier pour
  // que l'appelant puisse montrer la ligne fautive telle qu'elle est.
  const lignes: Array<{ numero: number; texte: string }> = [];
  lignesBrutes.forEach((texte, index) => {
    if (texte.trim() !== "") lignes.push({ numero: index + 1, texte });
  });
  if (lignes.length < 2) return { lignes: [], rejets: [] };

  // E3 : plafond de lignes de données (en-tête exclue) → throw contrôlé
  // en français, propagé tel quel par la route en 400.
  if (lignes.length - 1 > MAX_LIGNES_RELEVE) {
    throw new Error(
      `Fichier trop volumineux : plus de ${MAX_LIGNES_RELEVE} lignes (maximum).`,
    );
  }

  const ligneEntete = lignes[0].texte;
  const delimiteur = detecterDelimiteur(ligneEntete);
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
  const rejets: RejetLigne[] = [];

  for (const ligne of lignes.slice(1)) {
    const champs = diviserLigneCsv(ligne.texte, delimiteur);
    const date = parserDate(champs[indexDate] ?? "");
    const libelle = champs[indexLibelle] ?? "";

    if (!date) {
      rejets.push({ numero: ligne.numero, motif: "date" });
      continue;
    }
    if (!libelle) {
      rejets.push({ numero: ligne.numero, motif: "libelle" });
      continue;
    }

    let montant: number | null;
    if (indexMontant !== -1) {
      montant = parserMontant(champs[indexMontant] ?? "");
    } else {
      // C3 : plus de `?? 0` silencieux. Une cellule vide vaut 0 dans sa
      // direction (comportement historique, un seul des deux côtés rempli),
      // mais si les DEUX cellules sont vides ou si l'une est remplie mais
      // illisible, la ligne est rejetée : jamais de montant 0 inventé.
      const brutDebit = (champs[indexDebit] ?? "").trim();
      const brutCredit = (champs[indexCredit] ?? "").trim();
      if (!brutDebit && !brutCredit) {
        montant = null;
      } else {
        const debit = brutDebit ? parserMontant(brutDebit) : 0;
        const credit = brutCredit ? parserMontant(brutCredit) : 0;
        montant = debit === null || credit === null ? null : credit - Math.abs(debit);
      }
    }

    if (montant === null) {
      rejets.push({ numero: ligne.numero, motif: "montant" });
      continue;
    }

    resultat.push({ date, libelle, montant });
  }

  return { lignes: resultat, rejets };
}

// Signature historique conservée (retour tableau) : voir `ResultatReleve`.
export function parserCsv(contenu: string): LigneReleveBrute[] {
  return parserCsvAvecRapport(contenu).lignes;
}

export { parserCsvAvecRapport };

function formaterDateOfx(brut: string): string | null {
  const correspondance = brut.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!correspondance) return null;
  const [, annee, mois, jour] = correspondance;
  // Même validation calendaire que le CSV (E4) : un `<DTPOSTED>` du
  // type `20260231` ne doit pas atteindre Postgres.
  return validerDate(Number(annee), Number(mois), Number(jour));
}

function parserOfxAvecRapport(contenu: string): ResultatReleve {
  const blocs = contenu.match(/<STMTTRN>[\s\S]*?(?=<STMTTRN>|<\/BANKTRANLIST>|$)/g) ?? [];

  // E3 : plafond aussi côté OFX (un export OFX volumineux ne doit pas
  // non plus être accumulé sans borne).
  if (blocs.length > MAX_LIGNES_RELEVE) {
    throw new Error(
      `Fichier trop volumineux : plus de ${MAX_LIGNES_RELEVE} lignes (maximum).`,
    );
  }

  const resultat: LigneReleveBrute[] = [];
  const rejets: RejetLigne[] = [];

  blocs.forEach((bloc, index) => {
    const numero = index + 1;
    const dateBrute = bloc.match(/<DTPOSTED>([^\s<]+)/)?.[1];
    const montantBrut = bloc.match(/<TRNAMT>([^\s<]+)/)?.[1];
    const libelle =
      bloc.match(/<NAME>([^\n<]+)/)?.[1] ?? bloc.match(/<MEMO>([^\n<]+)/)?.[1] ?? "";

    if (!dateBrute) {
      rejets.push({ numero, motif: "date" });
      return;
    }
    if (!montantBrut) {
      rejets.push({ numero, motif: "montant" });
      return;
    }

    const date = formaterDateOfx(dateBrute);
    const montant = parserMontant(montantBrut);
    if (!date) {
      rejets.push({ numero, motif: "date" });
      return;
    }
    if (montant === null) {
      rejets.push({ numero, motif: "montant" });
      return;
    }

    resultat.push({ date, libelle: libelle.trim(), montant });
  });

  return { lignes: resultat, rejets };
}

// Signature historique conservée (retour tableau) : voir `ResultatReleve`.
export function parserOfx(contenu: string): LigneReleveBrute[] {
  return parserOfxAvecRapport(contenu).lignes;
}

export { parserOfxAvecRapport };

// C4 : variante avec rapport de rejets. `parserReleve` reste inchangé
// (appelant unique `releves-bancaires/import/route.ts`, hors périmètre) ;
// l'appelant pourra adopter cette fonction pour afficher « N lignes
// ignorées » sans changer le contrat des lignes valides.
export function parserReleveAvecRapport(
  contenu: string,
  format: "csv" | "ofx",
): ResultatReleve {
  return format === "ofx" ? parserOfxAvecRapport(contenu) : parserCsvAvecRapport(contenu);
}

export function parserReleve(
  contenu: string,
  format: "csv" | "ofx",
): LigneReleveBrute[] {
  return parserReleveAvecRapport(contenu, format).lignes;
}
