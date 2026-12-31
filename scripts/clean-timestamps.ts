/**
 * Nettoyage des horodatages non-UTC dans les fichiers du bus de coordination.
 *
 * Lit les fichiers du bus (par défaut : phase1-coord-log.md, phase1-coord-registry.md,
 * coord-tasks.md, handoff-coordinateurs.md, master-directives.md), détecte les
 * horodatages qui ne respectent pas le format ISO8601 UTC strict
 * (`AAAA-MM-JJTHH:mm:ss(.sss)?Z`) et, avec `--fix`, les réécrit en UTC.
 *
 * Modes :
 *   - sans flag : dry-run, liste les problèmes (aucune écriture) ;
 *   - `--fix`   : applique les corrections sur disque.
 *
 * Options :
 *   - `--files <liste>` : liste (séparée par virgules ou espaces) de fichiers
 *     à analyser (défaut : les 5 fichiers du bus).
 *
 * Sortie : JSON structuré sur stdout. Code retour 0 si aucune erreur, 1 sinon.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DOCS_DIR = path.join(ROOT, "docs");

const FICHIERS_PAR_DEFAUT = [
  "phase1-coord-log.md",
  "phase1-coord-registry.md",
  "coord-tasks.md",
  "handoff-coordinateurs.md",
  "master-directives.md",
];

interface Probleme {
  ligne: number;
  original: string;
  converti: string | null;
  raison: string;
  applique: boolean;
}

interface ResultatFichier {
  fichier: string;
  chemin: string;
  problemes: Probleme[];
  modifie: boolean;
  erreur?: string;
}

interface ResultatGlobal {
  mode: "dry-run" | "fix";
  fichiersAnalyses: number;
  problemesTrouves: number;
  fichiersModifies: number;
  fichiers: ResultatFichier[];
  erreurs: string[];
}

/** Horodatage ISO8601 UTC strict accepté. */
const REGEX_VALIDE_STRICT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

/** Recherche large de candidats horodatages dans une ligne. */
const REGEX_CANDIDAT =
  /\d{4}-\d{2}-\d{2}[T ]\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{1,2}:?\d{2})?|T\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{1,2}:?\d{2})?/g;

/** Dernier dimanche d'un mois (0-based) en UTC. */
function dernierDimanche(annee: number, mois: number): number {
  const dernierJour = new Date(Date.UTC(annee, mois + 1, 0)).getUTCDate();
  const dow = new Date(Date.UTC(annee, mois, dernierJour)).getUTCDay();
  return dernierJour - dow;
}

/** Offset Europe/Paris (CET +60 / CEST +120) en minutes pour une date UTC donnée. */
function offsetParisMinutes(utcMs: number): number {
  const d = new Date(utcMs);
  const annee = d.getUTCFullYear();
  const debutCEST = Date.UTC(annee, 2, dernierDimanche(annee, 2), 1, 0, 0);
  const finCEST = Date.UTC(annee, 9, dernierDimanche(annee, 9), 1, 0, 0);
  return utcMs >= debutCEST && utcMs < finCEST ? 120 : 60;
}

/** Parse les composants d'un horodatage naïf (sans fuseau). */
function parseComposants(texte: string): {
  annee: number;
  mois: number;
  jour: number;
  heure: number;
  minute: number;
  seconde: number;
  ms: number;
} | null {
  const m = texte.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.(\d+))?/,
  );
  if (!m) return null;
  return {
    annee: Number(m[1]),
    mois: Number(m[2]),
    jour: Number(m[3]),
    heure: Number(m[4]),
    minute: Number(m[5]),
    seconde: m[6] !== undefined ? Number(m[6]) : 0,
    ms: m[7] !== undefined ? Number(m[7].padEnd(3, "0").slice(0, 3)) : 0,
  };
}


/** Convertit un candidat en UTC strict, ou null si non convertible / à ignorer. */
function convertir(texte: string): { valeur: string | null; raison: string; ignorer: boolean } {
  const brut = texte.trim();

  // 1. Horodatage complet avec décalage (offset) → conversion directe.
  if (/\d{4}-\d{2}-\d{2}/.test(brut) && /[+-]\d{1,2}:?\d{2}$/.test(brut)) {
    const ms = Date.parse(brut.replace(" ", "T"));
    if (!Number.isNaN(ms)) {
      return { valeur: new Date(ms).toISOString().replace(/\.000Z$/, "Z"), raison: "offset", ignorer: false };
    }
    return { valeur: null, raison: "non-parseable", ignorer: false };
  }

  // 2. Horodatage naïf (sans fuseau) → supposer CET/CEST.
  if (/\d{4}-\d{2}-\d{2}/.test(brut) && !/(?:Z|[+-]\d)/.test(brut.slice(-6))) {
    // pas de suffixe tz
    if (!/[Z+-]/.test(brut.slice(-1))) {
      const c = parseComposants(brut);
      if (c) {
        const utcNaif = Date.UTC(c.annee, c.mois - 1, c.jour, c.heure, c.minute, c.seconde, c.ms);
        const offset = offsetParisMinutes(utcNaif);
        const ms = utcNaif - offset * 60_000;
        return { valeur: new Date(ms).toISOString().replace(/\.000Z$/, "Z"), raison: "naive-cet-cest", ignorer: false };
      }
    }
  }

  // 3. Horodatage avec Z mais syntaxe incomplète (secondes manquantes) → normaliser.
  if (/\d{4}-\d{2}-\d{2}/.test(brut) && /Z$/.test(brut)) {
    // Si déjà strict, ne devrait pas arriver ici (filtré en amont), mais on sécurise.
    if (REGEX_VALIDE_STRICT.test(brut)) {
      return { valeur: brut, raison: "deja-valide", ignorer: true };
    }
    const ms = Date.parse(brut.replace(" ", "T"));
    if (!Number.isNaN(ms)) {
      return { valeur: new Date(ms).toISOString().replace(/\.000Z$/, "Z"), raison: "z-incomplet", ignorer: false };
    }
  }

  // 4. Horodatage sans date (time-only), ex. T00:00:00.000Z → marquer, ne pas convertir.
  if (/^T\d/.test(brut)) {
    return { valeur: null, raison: "time-only-sans-date", ignorer: true };
  }

  return { valeur: null, raison: "non-reconnu", ignorer: false };
}

function resoudreChemin(nom: string): string | null {
  const candidats = [
    path.resolve(nom),
    path.join(DOCS_DIR, nom),
    path.join(ROOT, nom),
    path.join(process.cwd(), nom),
  ];
  for (const c of candidats) {
    try {
      if (fs.statSync(c).isFile()) return c;
    } catch {
      /* absent */
    }
  }
  return null;
}

function analyserFichier(chemin: string, fix: boolean): ResultatFichier {
  const nom = path.basename(chemin);
  const resultat: ResultatFichier = {
    fichier: nom,
    chemin,
    problemes: [],
    modifie: false,
  };

  if (!fs.existsSync(chemin)) {
    resultat.erreur = "fichier absent";
    return resultat;
  }

  let contenu: string;
  try {
    contenu = fs.readFileSync(chemin, "utf-8");
  } catch (e) {
    resultat.erreur = `lecture impossible : ${(e as Error).message}`;
    return resultat;
  }

  const lignes = contenu.split(/\r?\n/);
  const nouvelleLignes: string[] = [];
  let nbChangements = 0;

  for (let i = 0; i < lignes.length; i++) {
    const ligne = lignes[i];
    // On traite les candidats horodatages dans la ligne.
    let nouvelleLigne = ligne;
    // Collecter les matches avec positions pour remplacement sûr (de droite à gauche).
    const matches: { index: number; text: string }[] = [];
    let m: RegExpExecArray | null;
    const re = new RegExp(REGEX_CANDIDAT.source, "g");
    while ((m = re.exec(ligne)) !== null) {
      matches.push({ index: m.index, text: m[0] });
    }

    // Analyse gauche → droite pour conserver l'ordre des problèmes.
    type Conv = { index: number; text: string; conv: ReturnType<typeof convertir> };
    const conversions: Conv[] = [];
    for (const { index, text } of matches) {
      const valide = REGEX_VALIDE_STRICT.test(text.trim());
      if (valide) continue;
      const conv = convertir(text);
      conversions.push({ index, text, conv });
      const probleme: Probleme = {
        ligne: i + 1,
        original: text,
        converti: conv.valeur,
        raison: conv.raison,
        applique: false,
      };
      // applique sera ajusté ci-dessous si remplacement effectué.
      resultat.problemes.push(probleme);
    }

    // Remplacement de droite à gauche pour préserver les indices.
    for (let j = conversions.length - 1; j >= 0; j--) {
      const { index, text, conv } = conversions[j];
      if (conv.ignorer) continue;
      if (conv.valeur === null || conv.valeur === text) continue;
      if (fix) {
        nouvelleLigne =
          nouvelleLigne.slice(0, index) + conv.valeur + nouvelleLigne.slice(index + text.length);
        // marquer le problème correspondant comme appliqué
        const prob = resultat.problemes.find(
          (p) => p.ligne === i + 1 && p.original === text && p.converti === conv.valeur && !p.applique,
        );
        if (prob) prob.applique = true;
        nbChangements++;
      }
    }

    nouvelleLignes.push(nouvelleLigne);
  }

  const nouveauContenu = nouvelleLignes.join("\n");
  if (fix && nouveauContenu !== contenu) {
    try {
      fs.writeFileSync(chemin, nouveauContenu, "utf-8");
      resultat.modifie = true;
    } catch (e) {
      resultat.erreur = `écriture impossible : ${(e as Error).message}`;
    }
  }

  // Éviter le warning unused
  void nbChangements;

  return resultat;
}

function main(): void {
  const args = process.argv.slice(2);
  const fix = args.includes("--fix");

  // Parsing --files
  const fichiersDemandes: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--fix") continue;
    if (args[i] === "--files") {
      i++;
      while (i < args.length && !args[i].startsWith("--")) {
        for (const part of args[i].split(",")) {
          const t = part.trim();
          if (t) fichiersDemandes.push(t);
        }
        i++;
      }
      i--;
    }
  }

  const liste = fichiersDemandes.length > 0 ? fichiersDemandes : FICHIERS_PAR_DEFAUT;

  const resultat: ResultatGlobal = {
    mode: fix ? "fix" : "dry-run",
    fichiersAnalyses: 0,
    problemesTrouves: 0,
    fichiersModifies: 0,
    fichiers: [],
    erreurs: [],
  };

  for (const nom of liste) {
    const chemin = resoudreChemin(nom);
    if (!chemin) {
      const r: ResultatFichier = {
        fichier: nom,
        chemin: nom,
        problemes: [],
        modifie: false,
        erreur: "fichier introuvable",
      };
      resultat.fichiers.push(r);
      resultat.erreurs.push(`${nom}: fichier introuvable`);
      continue;
    }
    const r = analyserFichier(chemin, fix);
    resultat.fichiers.push(r);
    resultat.fichiersAnalyses++;
    resultat.problemesTrouves += r.problemes.length;
    if (r.modifie) resultat.fichiersModifies++;
    if (r.erreur) resultat.erreurs.push(`${r.fichier}: ${r.erreur}`);
  }

  process.stdout.write(JSON.stringify(resultat, null, 2) + "\n");

  process.exit(resultat.erreurs.length > 0 ? 1 : 0);
}

main();