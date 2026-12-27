// Lecture/écriture CSV minimaliste (RFC 4180 : champs entre guillemets,
// virgules et retours à la ligne échappés, guillemet doublé pour un
// guillemet littéral). Pas de dépendance externe : le besoin est simple et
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

function echapperChampCsv(valeur: unknown): string {
  const texte = valeur === null || valeur === undefined ? "" : String(valeur);
  if (/[",\n]/.test(texte)) {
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
  convertir: (ligne: Record<string, string>, numeroLigne: number) => LigneCsvVersObjet<T>,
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
