// Lecture/écriture CSV minimaliste (RFC 4180 : champs entre guillemets,
// virgules et retours à la ligne échappés, guillemet doublé pour un
// guillemet littéral). À l'écriture, les valeurs susceptibles d'être
// interprétées comme des formules (=, +, -, @, tabulation, retour chariot
// en tête) sont neutralisées par une apostrophe (anti formula injection).
// Pas de dépendance externe : le besoin est simple et
// borné (import/export d'une poignée de tables métier).

export function parserCsv(texte: string): string[][] {
  const lignes: string[][] = [];
  let ligne: string[] = [];
  let champ = "";
  let dansGuillemets = false;

  // Normalise les fins de ligne avant de parcourir caractère par caractère.
  const source = texte.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let i = 0; i < source.length; i += 1) {
    const c = source[i];

    if (dansGuillemets) {
      if (c === '"') {
        if (source[i + 1] === '"') {
          champ += '"';
          i += 1;
        } else {
          dansGuillemets = false;
        }
      } else {
        champ += c;
      }
      continue;
    }

    if (c === '"') {
      dansGuillemets = true;
    } else if (c === ",") {
      ligne.push(champ);
      champ = "";
    } else if (c === "\n") {
      ligne.push(champ);
      lignes.push(ligne);
      ligne = [];
      champ = "";
    } else {
      champ += c;
    }
  }

  // Dernier champ/ligne, sauf fichier vide ou terminé proprement par \n.
  if (champ.length > 0 || ligne.length > 0) {
    ligne.push(champ);
    lignes.push(ligne);
  }

  return lignes.filter((l) => !(l.length === 1 && l[0] === ""));
}

// Caractères qui, en tête de cellule, font interpréter la valeur comme une
// formule par Excel / LibreOffice / Google Sheets (injection de formules) :
// les classiques `= + - @` plus les variantes tabulation et retour chariot
// reconnues par certains tableurs.
const CARACTERES_DEBUT_FORMULE = "=+-@\t\r";

/**
 * Indique si une valeur écrite dans le CSV risque d'être évaluée comme une
 * formule : premier caractère significatif (les espaces de tête sont
 * ignorés) appartenant à `= + - @` ou à leurs variantes tabulation/retour
 * chariot. Une valeur vide ou entièrement composée d'espaces est sûre.
 */
function commenceCommeFormule(texte: string): boolean {
  for (const caractere of texte) {
    if (caractere === " ") continue; // espaces de tête ignorés
    return CARACTERES_DEBUT_FORMULE.includes(caractere);
  }
  return false;
}

function echapperChampCsv(valeur: unknown): string {
  let texte = valeur === null || valeur === undefined ? "" : String(valeur);

  // Neutralisation de l'injection de formules (P1-1) : on préfixe d'une
  // apostrophe toute valeur susceptible d'être évaluée comme une formule
  // (ex. `=cmd|' /C calc'!A0`, `=HYPERLINK(...)`, `@SUM(...)`). L'apostrophe
  // n'est ni un séparateur ni un guillemet CSV : le champ reste lisible et
  // n'est jamais exécuté à l'ouverture du fichier. Effet de bord assumé et
  // souhaitable : une valeur légitime commençant par `+` ou `-` (numéro de
  // téléphone `+33…`, montant négatif) est exportée en texte au lieu d'être
  // convertie en nombre par le tableur.
  if (commenceCommeFormule(texte)) {
    texte = `'${texte}`;
  }

  // RFC 4180 : guillemets, virgules et sauts de ligne obligent le champ
  // entre guillemets ; tout guillemet littéral est doublé. `\r` est bien
  // inclus (P2-1) : un retour chariot isolé ne doit pas casser
  // l'enregistrement ni injecter une ligne/une colonne supplémentaire.
  if (/[",\r\n]/.test(texte)) {
    return `"${texte.replace(/"/g, '""')}"`;
  }
  return texte;
}

export function genererCsv(entetes: string[], lignes: unknown[][]): string {
  const corps = [entetes, ...lignes]
    .map((ligne) => ligne.map(echapperChampCsv).join(","))
    .join("\r\n");
  return `${corps}\r\n`;
}

export type LigneCsvVersObjet<T> = {
  objet: T | null;
  erreur: string | null;
};

export type RapportImportCsv<T> = {
  totalLignes: number;
  valides: T[];
  erreurs: Array<{ ligne: number; message: string }>;
};

/**
 * Transforme les lignes d'un CSV (entêtes + données) en objets validés par
 * `convertir`, sans rien insérer : à appeler d'abord en aperçu (dryRun),
 * pour afficher le rapport d'erreurs avant toute écriture en base.
 */
export function validerLignesCsv<T>(
  lignes: string[][],
  convertir: (
    ligne: Record<string, string>,
    numeroLigne: number,
  ) => LigneCsvVersObjet<T>,
): RapportImportCsv<T> {
  if (lignes.length === 0) {
    return { totalLignes: 0, valides: [], erreurs: [] };
  }

  const [entetes, ...donnees] = lignes;
  const valides: T[] = [];
  const erreurs: Array<{ ligne: number; message: string }> = [];

  donnees.forEach((ligne, index) => {
    const numeroLigne = index + 2; // +1 entête, +1 car base 1
    const objetBrut: Record<string, string> = {};
    entetes.forEach((cle, i) => {
      objetBrut[cle.trim()] = (ligne[i] ?? "").trim();
    });

    const resultat = convertir(objetBrut, numeroLigne);
    if (resultat.erreur) {
      erreurs.push({ ligne: numeroLigne, message: resultat.erreur });
    } else if (resultat.objet) {
      valides.push(resultat.objet);
    }
  });

  return { totalLignes: donnees.length, valides, erreurs };
}
