//
// COORD1 — Automatisation centralisée du bus de coordination (tâches cron).
//
// Rôle :
//  - Ordonnancer les tâches **récurrentes** de maintenance du bus fichiers
//    (`docs/…`) via des expressions cron à 5 champs évaluées en UTC ;
//  - Exécuter les tâches **séquentiellement** (une seule à la fois, jamais de
//    concurrence sur le bus) sous verrou dédié `docs/lock-coord-automation.md`
//    (TTL 30 s) — distinct du verrou `docs/.coord-lock` de `coord-io.ts`, ce
//    qui permet de tourner en parallèle de `scripts/coord-polling.ts` ;
//  - Chaque tâche est **idempotente** : les préconditions sont vérifiées avant
//    exécution (aucun lock `locké` → saut, log déjà court → saut, registre
//    absent → saut, registre déjà normalisé → saut) ;
//  - Journalisation **structurée** de chaque exécution dans
//    `phase1-coord-log.md` (type `AUTOMATION`) + console ;
//  - Lecture **bornée** des fichiers du bus (`readLastLines` / `readBusFile`) :
//    seules les dernières N lignes sont lues à chaque run (RSI 2026-12-30),
//    même principe que `scripts/coord-polling.ts`. Exception : les tâches qui
//    **réécrivent** un fichier (rotation du log, sync registre) le relisent en
//    entier si la fenêtre est saturée — tronquer une écriture retour serait
//    destructif.
//
// Différence avec le polling :
//  - `scripts/coord-polling.ts` = surveillance continue (30 s), détection de
//    dérives, alertes, retry de messages sortants ;
//  - `scripts/coord-automation.ts` = actions de maintenance **planifiées**
//    (cron), correctives et régulières (tableau ci-dessous).
//
// Tâches (expressions cron, fuseau `CRON_TZ` = UTC) — les valeurs exactes
// sont dans les chaînes `cron:` de `construireTaches()` :
//
// | Tâche | Cron | Exécution | Description |
// |-------|------|-----------|-------------|
// | `nettoyer-locks` | `*/5 * * * *` | `scripts/clean-locks.ts --appliquer` | Libère les locks `locké` dont la tâche est `FAIT`/`ANNULE` ou l'owner sans heartbeat depuis > 15 min |
// | `rotation-log` | `0 * * * *` | in-process sous `withLock` (`coord-io.ts`) | Archive `phase1-coord-log.md` au-delà de 1000 lignes → `phase1-coord-log-AAAA-MM-JJ.md` |
// | `synchroniser-registry` | `*/10 * * * *` | in-process sous `withLock` (`coord-io.ts`) | Dédoublonne les IDs, normalise les 7 colonnes, force UTC, purge les entrées `libre` > 1 h |
// | `generer-status` | `*/2 * * * *` | `scripts/coord-status.ts` | Régénère `docs/coord-status.md` (métriques temps réel) |
// | `sante-agents` | `*/3 * * * *` | `scripts/coord-health.ts` | Vérifie les heartbeats, marque `stale`, alerte si > 15 min |
//
// Exécution :
//   npx.cmd tsx scripts/coord-automation.ts                 # scheduler infini
//   npx.cmd tsx scripts/coord-automation.ts --une-passe     # une exécution de chaque tâche
//   npx.cmd tsx scripts/coord-automation.ts --tache=rotation-log
//   npx.cmd tsx scripts/coord-automation.ts --list
//   node dist/scripts/coord-automation.js                   # production (compilé)
//
// Variables d'environnement :
//   AUTOMATION_ENABLED=true            false/0/no/off → moteur désactivé, sortie 0
//   CRON_TZ=UTC                        seul fuseau supporté pour l'évaluation cron
//   AUTOMATION_TICK_SEC=15             intervalle du scheduler (borné 5–60 s)
//   AUTOMATION_LOCK_TTL_MS=30000       TTL du verrou `lock-coord-automation.md`
//   AUTOMATION_ROTATION_LIGNES=1000    seuil de rotation du bus
//   AUTOMATION_APPLIQUER_LOCKS=true    false → `clean-locks.ts` en dry-run
//   AUTOMATION_JOURNAL_BUS=true        false → console uniquement (pas d'écriture bus)
//   AUTOMATION_SCRIPT_TIMEOUT_MS=120000 timeout des scripts enfant
//   AUTO_LOG_TAIL_LINES=200           dernières lignes lues de phase1-coord-log.md
//   AUTO_REGISTRY_TAIL_LINES=60       dernières lignes lues de phase1-coord-registry.md
//   AUTO_TASKS_TAIL_LINES=100         dernières lignes lues de coord-tasks.md
//   AUTO_DIRECTIVES_TAIL_LINES=80     dernières lignes lues de master-directives.md
//   AUTO_HANDOFF_TAIL_LINES=80        dernières lignes lues de handoff-coordinateurs.md
//   AUTO_CONFLITS_TAIL_LINES=100      dernières lignes lues de conflits.md
//
// Arrêt gracieux : SIGINT/SIGTERM → la tâche en cours va à son terme, le
// verrou est libéré (s'il appartient à ce process), état persisté, sortie 0.
//
// Conventions alignées sur `scripts/coord-status.ts` / `scripts/coord-io.ts`
// (chemins projet, commentaires en français, dégradation silencieuse si un
// fichier manque, écritures partagées sous verrou `withLock`).
//
import * as fs from "node:fs";
import * as path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { withLock } from "./coord-io";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DOCS_DIR = path.join(ROOT, "docs");
const SCRIPTS_DIR = path.join(ROOT, "scripts");

const CHEMINS = {
  log: path.join(DOCS_DIR, "phase1-coord-log.md"),
  registre: path.join(DOCS_DIR, "phase1-coord-registry.md"),
  /** Verrou dédié à l'automation (TTL 30 s) — distinct de `.coord-lock`. */
  verrou: path.join(DOCS_DIR, "lock-coord-automation.md"),
  etat: path.join(DOCS_DIR, "coord-automation-state.json"),
} as const;

/** Nombre de colonnes normalisées du registre (ID → Dernier Update). */
const COLONNES_REGISTRE = 7;
/** Une entrée `libre` est purgée au-delà de cette ancienneté (1 h). */
const SEUIL_PURGE_LIBRE_MS = 60 * 60 * 1000;
/** Une entrée `ARCHIVÉ` est purgée au-delà de cette ancienneté (24 h). */
const SEUIL_PURGE_ARCHIVE_MS = 24 * 60 * 60 * 1000;

/* ------------------------------------------------------------------ */
/* Configuration (variables d'environnement)                           */
/* ------------------------------------------------------------------ */

export interface ConfigAutomation {
  /** `AUTOMATION_ENABLED` : false/0/no/off désactive le scheduler. */
  active: boolean;
  /** `CRON_TZ` : affichage uniquement, l'évaluation cron est toujours UTC. */
  tz: string;
  /** Intervalle du tick de scheduler en secondes (5–60). */
  tickSec: number;
  /** TTL du verrou `lock-coord-automation.md` (ms). */
  verrouTtlMs: number;
  /** Seuil de rotation du bus en nombre de lignes. */
  rotationSeuilLignes: number;
  /** `AUTOMATION_APPLIQUER_LOCKS` : false → dry-run de `clean-locks.ts`. */
  appliquerLocks: boolean;
  /** `AUTOMATION_JOURNAL_BUS` : false → console uniquement. */
  journalBus: boolean;
  /** Timeout des scripts enfant (ms). */
  scriptTimeoutMs: number;
}

function entierEnv(cle: string, defaut: number, min: number, max: number): number {
  const brut = process.env[cle];
  if (brut === undefined || brut.trim() === "") return defaut;
  const n = Number.parseInt(brut, 10);
  if (!Number.isFinite(n)) return defaut;
  return Math.min(max, Math.max(min, n));
}

function booleenEnv(cle: string, defaut: boolean): boolean {
  const brut = (process.env[cle] ?? "").trim().toLowerCase();
  if (brut === "") return defaut;
  return !["false", "0", "no", "off"].includes(brut);
}

/** Lit la configuration du moteur depuis les variables d'environnement. */
export function lireConfigEnv(): ConfigAutomation {
  return {
    active: booleenEnv("AUTOMATION_ENABLED", true),
    tz: (process.env.CRON_TZ ?? "UTC").trim() || "UTC",
    tickSec: entierEnv("AUTOMATION_TICK_SEC", 15, 5, 60),
    verrouTtlMs: entierEnv("AUTOMATION_LOCK_TTL_MS", 30_000, 1_000, 300_000),
    rotationSeuilLignes: entierEnv("AUTOMATION_ROTATION_LIGNES", 1_000, 10, 100_000),
    appliquerLocks: booleenEnv("AUTOMATION_APPLIQUER_LOCKS", true),
    journalBus: booleenEnv("AUTOMATION_JOURNAL_BUS", true),
    scriptTimeoutMs: entierEnv("AUTOMATION_SCRIPT_TIMEOUT_MS", 120_000, 5_000, 600_000),
  };
}

/* ------------------------------------------------------------------ */
/* Lecture bornée du bus (tail)                                        */
/* ------------------------------------------------------------------ */

// RSI 2026-12-30T21:15:00Z — Validation lecture tail automation:
// Même principe que polling. Fichiers critiques (log, tasks) → tail 200/100.
// Autres < 100 lignes → lecture complète.
// Gain I/O identique. Évite lecture 100 KB+ à chaque run cron (5min).

/** Dernières lignes lues par fichier du bus (RSI 2026-12-30, surchargeables). */
const TAIL_LOG = entierEnv("AUTO_LOG_TAIL_LINES", 200, 1, 100_000);
const TAIL_REGISTRY = entierEnv("AUTO_REGISTRY_TAIL_LINES", 60, 1, 100_000);
const TAIL_TASKS = entierEnv("AUTO_TASKS_TAIL_LINES", 100, 1, 100_000);
const TAIL_DIRECTIVES = entierEnv("AUTO_DIRECTIVES_TAIL_LINES", 80, 1, 100_000);
const TAIL_HANDOFF = entierEnv("AUTO_HANDOFF_TAIL_LINES", 80, 1, 100_000);
const TAIL_CONFLITS = entierEnv("AUTO_CONFLITS_TAIL_LINES", 100, 1, 100_000);
const TAIL_PROTOCOL = 90; // coord-protocol.md : petit, lecture (quasi) complète
const TAIL_STATUT = 15; // coord-status.md : minimal
const TAIL_HEARTBEAT = 10; // heartbeat-*.md : ~10 lignes par fichier
const TAIL_LOCK = 20; // lock-*.md : ~20 lignes par fichier

/**
 * Fenêtre des `maxLignes` dernières lignes d'un fichier, lue sans jamais
 * charger le fichier entier : des morceaux de `pas` octets sont lus depuis la
 * fin (équivalent de `tail -n N`, en Node pur — pas de dépendance shell) jusqu'à
 * couvrir `maxLignes + 1` sauts de ligne. La découverte démarre sur une
 * frontière de ligne : aucun caractère UTF-8 n'est tronqué (pas de faux U+FFFD).
 * `maxLignes <= 0` → lecture complète.
 *
 * `complet: true` = le fichier entier a été lu (fenêtre non saturée) : les
 * lignes retournées sont alors intégrales, **sans** troncature de la première.
 */
function lireFenetre(
  filePath: string,
  maxLignes: number,
): { lignes: string[]; complet: boolean } {
  if (maxLignes <= 0) {
    try {
      return { lignes: fs.readFileSync(filePath, "utf-8").split(/\r?\n/), complet: true };
    } catch {
      return { lignes: [], complet: true };
    }
  }
  let fd: number | null = null;
  try {
    fd = fs.openSync(filePath, "r");
    const taille = fs.fstatSync(fd).size;
    if (taille === 0) return { lignes: [], complet: true };
    const pas = Math.min(64 * 1024, Math.max(8 * 1024, maxLignes * 128));
    const morceaux: Buffer[] = [];
    let fin = taille;
    let sauts = 0;
    while (fin > 0 && sauts <= maxLignes) {
      const depart = Math.max(0, fin - pas);
      // Buffer zéroisé (jamais d'octets non initialisés → pas de faux sauts).
      const morceau = Buffer.alloc(fin - depart);
      const lus = fs.readSync(fd, morceau, 0, morceau.length, depart);
      for (let i = 0; i < lus; i++) if (morceau[i] === 0x0a) sauts++;
      morceaux.unshift(morceau.subarray(0, lus));
      fin = depart;
    }
    const brut = Buffer.concat(morceaux);
    // Un fichier terminé par un saut de ligne produit un `""` final en split :
    // ce n'est PAS une ligne, on l'exclut du comptage puis on le restitue tel
    // quel pour reproduire exactement `readFileSync().split(/\r?\n/)`.
    const separer = (texte: string): { lignes: string[]; avecFin: boolean } => {
      const brut2 = texte.split(/\r?\n/);
      const avecFin = brut2.length > 0 && brut2[brut2.length - 1] === "";
      return { lignes: avecFin ? brut2.slice(0, -1) : brut2, avecFin };
    };
    const suffixer = (lignes: string[], avecFin: boolean): string[] => {
      const fin = avecFin ? [""] : [];
      return [...lignes.slice(-maxLignes), ...fin];
    };
    if (fin === 0) {
      // Début du fichier atteint : tout est lu.
      const { lignes: toutes, avecFin } = separer(brut.toString("utf-8"));
      if (toutes.length <= maxLignes) {
        return { lignes: avecFin ? [...toutes, ""] : toutes, complet: true };
      }
      // Entier lu mais plus long que la fenêtre → suffixe seulement (le contenu
      // retourné n'est PAS complet : une réécriture devra le relire en entier).
      return { lignes: suffixer(toutes, avecFin), complet: false };
    }
    // Fenêtre saturée : la première ligne est tronquée → on démarre après son saut.
    const nl = brut.indexOf(0x0a);
    if (nl === -1) return { lignes: [], complet: false };
    const { lignes: fenetre, avecFin } = separer(brut.subarray(nl + 1).toString("utf-8"));
    return { lignes: suffixer(fenetre, avecFin), complet: false };
  } catch {
    return { lignes: [], complet: false };
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        /* déjà fermé */
      }
    }
  }
}

/**
 * Lit les `maxLignes` dernières lignes d'un fichier (UTF-8) sans jamais charger
 * le fichier entier — équivalent de `tail -n N`. `maxLignes <= 0` → lecture
 * complète. `[]` si absent/illisible (dégradation silencieuse).
 */
export function readLastLines(filePath: string, maxLignes: number): string[] {
  return lireFenetre(filePath, maxLignes).lignes;
}

/** Règle de lecture d'un fichier du bus : chemin + nombre de dernières lignes. */
export interface RegleBus {
  /** Chemin absolu du fichier dans `docs/`. */
  chemin: string;
  /** Nombre de dernières lignes lues (`0` = fichier entier). */
  maxLignes: number;
}

/**
 * Mapping « nom de fichier du bus » → (chemin, dernières N lignes), table RSI
 * 2026-12-30. Les fichiers à noms dynamiques (`lock-*.md`, `heartbeat-*.md`)
 * sont résolus par motif ; tout autre nom → lecture complète (`0`).
 */
export function regleBus(nomFichier: string): RegleBus {
  const base = path.basename(nomFichier);
  const complet = { chemin: path.join(DOCS_DIR, base), maxLignes: 0 };
  switch (base) {
    case "phase1-coord-log.md":
      return { chemin: path.join(DOCS_DIR, base), maxLignes: TAIL_LOG };
    case "phase1-coord-registry.md":
      return { chemin: path.join(DOCS_DIR, base), maxLignes: TAIL_REGISTRY };
    case "coord-tasks.md":
      return { chemin: path.join(DOCS_DIR, base), maxLignes: TAIL_TASKS };
    case "master-directives.md":
      return { chemin: path.join(DOCS_DIR, base), maxLignes: TAIL_DIRECTIVES };
    case "handoff-coordinateurs.md":
      return { chemin: path.join(DOCS_DIR, base), maxLignes: TAIL_HANDOFF };
    case "conflits.md":
      return { chemin: path.join(DOCS_DIR, base), maxLignes: TAIL_CONFLITS };
    case "coord-protocol.md":
      return { chemin: path.join(DOCS_DIR, base), maxLignes: TAIL_PROTOCOL };
    case "coord-status.md":
      return { chemin: path.join(DOCS_DIR, base), maxLignes: TAIL_STATUT };
    default:
      if (/^lock-[^/\\]+\.md$/.test(base)) return { chemin: path.join(DOCS_DIR, base), maxLignes: TAIL_LOCK };
      if (/^(?:phase1-)?heartbeat-[^/\\]+\.md$/.test(base)) {
        return { chemin: path.join(DOCS_DIR, base), maxLignes: TAIL_HEARTBEAT };
      }
      return complet; // hors table RSI (coord-prompts-sous-agents.md…) : entier
  }
}

/**
 * Lit un fichier du bus en bornant la lecture à ses `maxLignes` dernières
 * lignes (`readLastLines` + `regleBus`). Fichier absent → `[]`.
 */
export function readBusFile(nomFichier: string): string[] {
  const regle = regleBus(nomFichier);
  return readLastLines(regle.chemin, regle.maxLignes);
}

/**
 * Comme `readBusFile` mais **sécurisé pour une écriture retour** : si la
 * fenêtre est saturée (le fichier est plus long que `maxLignes`), le fichier
 * est relu en entier — sinon la réécriture tronquerait les lignes anciennes.
 * Exception RSI identique à `synchroniserRegistry()` de `coord-polling.ts`.
 */
export function readBusFilePourEcriture(nomFichier: string): string[] {
  const regle = regleBus(nomFichier);
  const { lignes, complet } = lireFenetre(regle.chemin, regle.maxLignes);
  if (complet) return lignes; // fenêtre non saturée = fichier entier lu
  return lireFenetre(regle.chemin, 0).lignes; // saturé → relecture complète
}

/* ------------------------------------------------------------------ */
/* Évaluateur cron (5 champs, UTC)                                     */
/* ------------------------------------------------------------------ */

/**
 * Évalue un champ cron (`*`, `n`, `a-b`, `a-b/n`, `*` + `/n` (pas), liste `a,b,c`)
 * contre une valeur. `false` = champ invalide ou non correspondant.
 */
export function correspondChamp(
  champ: string,
  valeur: number,
  min: number,
  max: number,
): boolean {
  for (const token of champ.split(",")) {
    const [plage, pasBrut] = token.split("/");
    const pas = pasBrut === undefined ? 1 : Number.parseInt(pasBrut, 10);
    if (!Number.isInteger(pas) || pas <= 0) return false;
    let debut: number;
    let fin: number;
    if (plage === "*") {
      debut = min;
      fin = max;
    } else if (plage.includes("-")) {
      const bornes = plage.split("-");
      const b1 = Number.parseInt(bornes[0], 10);
      const b2 = Number.parseInt(bornes[1], 10);
      if (!Number.isInteger(b1) || !Number.isInteger(b2)) return false;
      debut = b1;
      fin = b2;
    } else {
      const n = Number.parseInt(plage, 10);
      if (!Number.isInteger(n)) return false;
      if (pasBrut === undefined) {
        if (valeur === n) return true;
        continue;
      }
      debut = n;
      fin = max;
    }
    if (valeur >= debut && valeur <= fin && (valeur - debut) % pas === 0) return true;
  }
  return false;
}

/**
 * Évalue une expression cron 5 champs (`min heure jour mois jour-semaine`)
 * contre une date, **en UTC** (conforme `CRON_TZ=UTC`).
 *
 * Sémantique POSIX : si jour-de-mois et jour-semaine sont tous deux
 * restreints, la ligne correspond si l'un des deux correspond.
 */
export function correspondCron(expression: string, date: Date): boolean {
  const champs = expression.trim().split(/\s+/);
  if (champs.length !== 5) return false;
  const [minutes, heures, jourMois, mois, jourSemaine] = champs;
  // 7 = dimanche en complément de 0.
  const dow = jourSemaine
    .split(",")
    .map((t) => (t === "7" ? "0" : t))
    .join(",");
  const okMin = correspondChamp(minutes, date.getUTCMinutes(), 0, 59);
  const okHeure = correspondChamp(heures, date.getUTCHours(), 0, 23);
  const okMois = correspondChamp(mois, date.getUTCMonth() + 1, 1, 12);
  if (!okMin || !okHeure || !okMois) return false;
  const okJour = correspondChamp(jourMois, date.getUTCDate(), 1, 31);
  const okDow = correspondChamp(dow, date.getUTCDay(), 0, 6);
  if (jourMois !== "*" && jourSemaine !== "*") return okJour || okDow;
  return okJour && okDow;
}

/** Clé de minute UTC (`AAAA-MM-JJTHH:mm`) dédupliquant les exécutions. */
function cleMinute(date: Date): string {
  return date.toISOString().slice(0, 16);
}

/* ------------------------------------------------------------------ */
/* Dates du registre (UTC)                                             */
/* ------------------------------------------------------------------ */

/** Analyse `AAAA-MM-JJTHH:mm[:ss][Z|±hh:mm]` (espace accepté) → composants. */
function analyserDate(valeur: string): { base: string; suffixe: string } | null {
  const m = valeur
    .trim()
    .match(/^(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?)(Z|[+-]\d{2}:?\d{2})?$/i);
  if (!m) return null;
  let base = m[1].replace(" ", "T");
  const suffixe = m[2] ?? "Z";
  // `HH:mm` sans secondes → ajouter `:00` (parse ISO plus permissif).
  if (base.split("T")[1].split(":").length === 2) base = `${base}:00`;
  return { base, suffixe };
}

/** Horodatage en ms ; `null` si la valeur n'est pas une date lisible. */
export function horodatageMs(valeur: string): number | null {
  const d = analyserDate(valeur);
  if (!d) return null;
  const ts = Date.parse(`${d.base}${d.suffixe}`);
  return Number.isNaN(ts) ? null : ts;
}

/**
 * Force une date en UTC : sans fuseau = interprétée en UTC, avec décalage =
 * convertie, sortie `AAAA-MM-JJTHH:mm:ssZ`. Non-date (« — (à confirmer) »)
 * laissée intacte.
 */
export function forcerUTC(valeur: string): string {
  const d = analyserDate(valeur);
  if (!d) return valeur;
  const ts = Date.parse(`${d.base}${d.suffixe}`);
  if (Number.isNaN(ts)) return valeur;
  return `${new Date(ts).toISOString().slice(0, 19)}Z`;
}

/* ------------------------------------------------------------------ */
/* Synchronisation du registre (fonction pure, testable)               */
/* ------------------------------------------------------------------ */

export interface ResultatSync {
  lignes: string[];
  modifie: boolean;
  entrees: number;
  doublons: number;
  purges: number;
}

/** Ligne de séparation `|----|----|` d'un tableau Markdown. */
function estLigneSeparee(ligne: string): boolean {
  return /^\|[\s|:-]+\|$/.test(ligne.replace(/\s/g, ""));
}

/** Découpe `| a | b |` → `["a", "b"]` (trim). `null` si hors tableau. */
function decouperLigneTable(ligne: string): string[] | null {
  const brut = ligne.trim();
  if (!brut.startsWith("|")) return null;
  const morceaux = brut.split("|");
  morceaux.shift(); // cellule vide avant le premier `|`
  if (morceaux.length > 0 && morceaux[morceaux.length - 1].trim() === "") {
    morceaux.pop(); // cellule vide après le dernier `|`
  }
  return morceaux.map((m) => m.trim());
}

/** Ramène une ligne de données à 7 colonnes et force les dates en UTC. */
function normaliserColonnes(brut: string[]): string[] {
  let cells = [...brut];
  if (cells.length > COLONNES_REGISTRE) {
    // Débordement → surplus fusionné dans la colonne Mission (jamais de perte).
    const surplus = cells.length - COLONNES_REGISTRE;
    const mission = cells.slice(3, 4 + surplus).join(" ; ");
    const reste = cells.slice(4 + surplus);
    cells = [cells[0], cells[1], cells[2], mission, ...reste];
  }
  while (cells.length < COLONNES_REGISTRE) cells.push("–");
  cells[1] = forcerUTC(cells[1]);
  cells[6] = forcerUTC(cells[6]);
  return cells;
}

/**
 * Synchronise les lignes du registre :
 *  - dédoublonne les IDs (garde la ligne au Dernier Update le plus récent) ;
 *  - normalise à 7 colonnes (surplus fusionné dans Mission) ;
 *  - force les dates en UTC (colonnes Horodatage et Dernier Update) ;
 *  - purge les entrées `libre` dont le dernier update a > 1 h.
 *
 * Fonction pure : ne touche pas au disque (l'appelant écrit sous `withLock`).
 */
export function synchroniserLignes(lignes: string[], maintenant: number): ResultatSync {
  // 1. Indexer les lignes de données par ID (déduplication).
  const suppression = new Set<number>();
  const garder = new Map<number, string[]>();
  const meilleure = new Map<string, { index: number; score: number }>();
  let doublons = 0;

  for (let i = 0; i < lignes.length; i++) {
    const ligne = lignes[i];
    if (!ligne.trim().startsWith("|") || estLigneSeparee(ligne)) continue;
    const cells = decouperLigneTable(ligne);
    if (!cells || cells.length === 0) continue;
    const id = cells[0];
    if (!id || id.toLowerCase() === "id") continue; // en-tête
    const score = Math.max(horodatageMs(cells[6] ?? "") ?? 0, horodatageMs(cells[1] ?? "") ?? 0);
    const existante = meilleure.get(id);
    if (!existante) {
      meilleure.set(id, { index: i, score });
      garder.set(i, cells);
      continue;
    }
    doublons++;
    if (score >= existante.score) {
      // Ligne la plus récente remplace l'ancienne (fin de table gagne en égalité).
      suppression.add(existante.index);
      garder.delete(existante.index);
      meilleure.set(id, { index: i, score });
      garder.set(i, cells);
    } else {
      suppression.add(i);
    }
  }

  // 2. Purge des entrées `libre` dont le dernier update a > 1 h.
  let purges = 0;
  for (const [index, cells] of garder) {
    const statutBrut = (cells[2] ?? "").trim().toLowerCase();
    const statut = statutBrut.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const ts = horodatageMs(cells[6] ?? "") ?? horodatageMs(cells[1] ?? "");
    if (statut.startsWith("libre")) {
      if (ts !== null && maintenant - ts > SEUIL_PURGE_LIBRE_MS) {
        suppression.add(index);
        garder.delete(index);
        purges++;
      }
      continue;
    }
    if (statut.startsWith("archive")) {
      if (ts !== null && maintenant - ts > SEUIL_PURGE_ARCHIVE_MS) {
        suppression.add(index);
        garder.delete(index);
        purges++;
      }
      continue;
    }
  }

  // 3. Reconstruction : lignes conservées normalisées, autres lignes intactes.
  const normalisees = new Map<number, string[]>();
  for (const [index, cells] of garder) normalisees.set(index, normaliserColonnes(cells));

  const sortie: string[] = [];
  let entrees = 0;
  for (let i = 0; i < lignes.length; i++) {
    if (suppression.has(i)) continue;
    const norm = normalisees.get(i);
    if (norm) {
      sortie.push(`| ${norm.join(" | ")} |`);
      entrees++;
    } else {
      sortie.push(lignes[i]);
    }
  }

  return {
    lignes: sortie,
    modifie: sortie.join("\n") !== lignes.join("\n"),
    entrees,
    doublons,
    purges,
  };
}

/* ------------------------------------------------------------------ */
/* État persistant                                                     */
/* ------------------------------------------------------------------ */

interface CompteTache {
  executions: number;
  echecs: number;
  derniereExecution: string;
  derniereDureeMs: number;
}

interface EtatAutomation {
  version: number;
  demarrage: string;
  dernierTick: string;
  ticks: number;
  totalExecutions: number;
  totalEchecs: number;
  /** Nom de tâche → dernière minute UTC d'exécution (anti-double). */
  dernieresExecutions: Record<string, string>;
  /** Nom de tâche → compteurs cumulés. */
  comptes: Record<string, CompteTache>;
}

function etatVide(): EtatAutomation {
  return {
    version: 1,
    demarrage: new Date().toISOString(),
    dernierTick: "",
    ticks: 0,
    totalExecutions: 0,
    totalEchecs: 0,
    dernieresExecutions: {},
    comptes: {},
  };
}

/* ------------------------------------------------------------------ */
/* Types de tâches                                                     */
/* ------------------------------------------------------------------ */

export type Niveau = "INFO" | "ACTION" | "ALERTE" | "ERREUR";

export interface ResultatTache {
  ok: boolean;
  /** `true` = précondition non remplie, rien fait (ce n'est pas une erreur). */
  ignore: boolean;
  detail: string;
  /** Force le niveau `ALERTE` même en cas de succès (ex. heartbeats stale). */
  alerte?: boolean;
}

export interface DefinitionTache {
  nom: string;
  cron: string;
  description: string;
  executer: () => Promise<ResultatTache>;
}

/* ------------------------------------------------------------------ */
/* Moteur                                                              */
/* ------------------------------------------------------------------ */

export class CoordAutomation {
  private readonly taches: DefinitionTache[];
  private readonly etat: EtatAutomation;
  private minuteCourante = "";
  private file: string[] = [];
  private enCours = false;
  private tour: Promise<void> = Promise.resolve();
  private arretDemande = false;
  private timer: NodeJS.Timeout | null = null;
  private heavyTimer: NodeJS.Timeout | null = null;
  private statusTimer: NodeJS.Timeout | null = null;

  constructor(private readonly config: ConfigAutomation) {
    this.taches = this.construireTaches();
    for (const tache of this.taches) {
      if (tache.cron.trim().split(/\s+/).length !== 5) {
        console.warn(`[coord-automation] expression cron invalide pour ${tache.nom} : « ${tache.cron} »`);
      }
    }
    this.etat = this.lireEtat();
  }

  /** Liste les tâches planifiées (lecture seule). */
  public listerTaches(): readonly DefinitionTache[] {
    return this.taches;
  }

  /* ---------------- Scheduler ---------------- */

  /**
   * Un tick : détecte les tâches dues cette minute (cron UTC), les enfile
   * puis les exécute **séquentiellement**. Idempotent : une tâche n'est
   * planifiée qu'une fois par minute.
   */
  public async tick(maintenant: Date = new Date()): Promise<void> {
    if (this.arretDemande) return;
    const minute = cleMinute(maintenant);
    if (minute !== this.minuteCourante) {
      this.minuteCourante = minute;
      for (const tache of this.taches) {
        if (this.etat.dernieresExecutions[tache.nom] === minute) continue;
        if (!correspondCron(tache.cron, maintenant)) continue;
        this.etat.dernieresExecutions[tache.nom] = minute;
        this.file.push(tache.nom);
      }
    }
    this.etat.ticks++;
    this.etat.dernierTick = new Date().toISOString();
    if (!this.enCours) this.tour = this.viderFile();
    await this.tour;
    this.ecrireEtat();
  }

  /** Vide la file d'attente, une tâche à la fois (aucune concurrence). */
  private async viderFile(): Promise<void> {
    if (this.enCours) return;
    this.enCours = true;
    try {
      while (this.file.length > 0 && !this.arretDemande) {
        const nom = this.file.shift();
        if (!nom) break;
        await this.executerTache(nom);
      }
    } finally {
      this.enCours = false;
    }
  }

  /** Démarre le scheduler (tick immédiat puis boucle `tickSec`). */
  public async demarrer(): Promise<void> {
    if (!this.config.active) {
      console.log(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: "INFO",
          task: "scheduler",
          message: "AUTOMATION_ENABLED=false — moteur désactivé, rien à planifier",
        }),
      );
      return;
    }
    await this.journaliser(
      "INFO",
      "scheduler",
      `démarrage — ${this.taches.length} tâches, heavy 300000 ms, status 30000 ms, TZ UTC`,
    );
    const tachesLourdes = ["nettoyer-locks", "synchroniser-registry", "sante-agents", "nettoyer-horodatages-non-utc"];
    const executerLourdes = async (): Promise<void> => {
      for (const nom of tachesLourdes) {
        try {
          await this.executerTache(nom);
        } catch (e) {
          await this.journaliser("ERREUR", nom, `exception non interceptée : ${String(e)}`);
        }
      }
    };
    const executerStatus = async (): Promise<void> => {
      try {
        await this.executerTache("generer-status");
      } catch (e) {
        await this.journaliser("ERREUR", "generer-status", `exception non interceptée : ${String(e)}`);
      }
    };
    this.heavyTimer = setInterval(() => {
      void executerLourdes();
    }, 300000);
    this.statusTimer = setInterval(() => {
      void executerStatus();
    }, 30000);
    void executerLourdes();
    void executerStatus();
  }

  /**
   * Arrêt gracieux : plus de planification, attend la tâche en cours,
   * persiste l'état, libère le verrou (s'il nous appartient).
   */
  public async arreter(): Promise<void> {
    this.arretDemande = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.heavyTimer) {
      clearInterval(this.heavyTimer);
      this.heavyTimer = null;
    }
    if (this.statusTimer) {
      clearInterval(this.statusTimer);
      this.statusTimer = null;
    }
    await this.tour; // la tâche en cours va à son terme
    this.ecrireEtat();
    this.libererVerrou();
    await this.journaliser(
      "INFO",
      "scheduler",
      `arrêt gracieux — ${this.etat.totalExecutions} exécution(s), ${this.etat.totalEchecs} échec(s)`,
    );
  }

  /* ---------------- Exécution ---------------- */

  /**
   * Exécute une tâche par son nom, sous verrou, avec préconditions.
   * @returns `true` si la tâche a réussi (ou a été ignorée proprement).
   */
  public async executerTache(nom: string): Promise<boolean> {
    const tache = this.taches.find((t) => t.nom === nom);
    if (!tache) {
      await this.journaliser("ERREUR", nom, "tâche inconnue — ignorée");
      return false;
    }
    const debut = Date.now();
    if (!this.prendreVerrou(nom)) {
      await this.journaliser(
        "ALERTE",
        nom,
        "verrou docs/lock-coord-automation.md tenu ailleurs — exécution sautée (dédoublonnage)",
      );
      return false;
    }
    let ok = false;
    try {
      const resultat = await tache.executer();
      ok = resultat.ok;
      const duree = Date.now() - debut;
      const niveau: Niveau = !resultat.ok
        ? "ERREUR"
        : resultat.alerte
          ? "ALERTE"
          : resultat.ignore
            ? "INFO"
            : "ACTION";
      this.enregistrerCompte(nom, ok, duree);
      await this.journaliser(niveau, nom, resultat.detail, duree);
      this.ecrireEtat();
      return ok;
    } catch (e) {
      const duree = Date.now() - debut;
      this.enregistrerCompte(nom, false, duree);
      await this.journaliser("ERREUR", nom, `exception non interceptée : ${String(e)}`, duree);
      this.ecrireEtat();
      return false;
    } finally {
      this.libererVerrou();
    }
  }

  /** Exécute chaque tâche une fois (bypass cron) — mode `--une-passe`. */
  public async unePasse(): Promise<void> {
    for (const tache of this.taches) {
      await this.executerTache(tache.nom);
    }
  }

  private enregistrerCompte(nom: string, ok: boolean, duree: number): void {
    this.etat.totalExecutions++;
    if (!ok) this.etat.totalEchecs++;
    const compte: CompteTache = this.etat.comptes[nom] ?? {
      executions: 0,
      echecs: 0,
      derniereExecution: "",
      derniereDureeMs: 0,
    };
    compte.executions++;
    if (!ok) compte.echecs++;
    compte.derniereExecution = new Date().toISOString();
    compte.derniereDureeMs = duree;
    this.etat.comptes[nom] = compte;
  }

  /* ---------------- Verrou automation ---------------- */

  /** Prend `docs/lock-coord-automation.md` (création `wx` atomique, TTL 30 s). */
  private prendreVerrou(tache: string): boolean {
    try {
      const maintenant = Date.now();
      try {
        const fd = fs.openSync(CHEMINS.verrou, "wx");
        try {
          fs.writeSync(
            fd,
            `${maintenant}\n${process.pid}\n${tache}\n${new Date(maintenant).toISOString()}\n`,
          );
        } finally {
          fs.closeSync(fd);
        }
        return true;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") return false;
      }
      // Verrou existant : TTL dépassé → forcer (crash d'une automation antérieure).
      const contenu = fs.readFileSync(CHEMINS.verrou, "utf-8");
      const ts = Number.parseInt(contenu.split("\n")[0] ?? "", 10);
      if (!Number.isFinite(ts) || maintenant - ts <= this.config.verrouTtlMs) return false;
      fs.unlinkSync(CHEMINS.verrou);
      return this.prendreVerrou(tache);
    } catch {
      return false;
    }
  }

  /** Libère le verrou **seulement s'il appartient à ce process**. */
  private libererVerrou(): void {
    try {
      const contenu = fs.readFileSync(CHEMINS.verrou, "utf-8");
      if (!contenu.includes(`\n${process.pid}\n`)) return; // tenu par un autre
      fs.unlinkSync(CHEMINS.verrou);
    } catch {
      // absent ou illisible : rien à libérer
    }
  }

  /* ---------------- Journal structuré ---------------- */

  private async journaliser(
    niveau: Niveau,
    tache: string,
    message: string,
    dureeMs?: number,
  ): Promise<void> {
    const horodatage = new Date().toISOString();
    const detail = dureeMs !== undefined ? `${message} (${dureeMs} ms)` : message;
    console.log(JSON.stringify({ timestamp: horodatage, level: niveau, task: tache, message: detail }));
    if (!this.config.journalBus) return;
    try {
      const cellule = detail.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
      const ligne = `| AUTOMATION | ${horodatage} | ${tache} | ${cellule} | ${niveau} |\n`;
      await withLock(async () => {
        fs.appendFileSync(CHEMINS.log, ligne, "utf-8");
      });
    } catch {
      // Dégradation silencieuse : le journal du bus n'est jamais bloquant.
    }
  }

  /* ---------------- État ---------------- */

  private lireEtat(): EtatAutomation {
    try {
      const brut = JSON.parse(fs.readFileSync(CHEMINS.etat, "utf-8")) as Partial<EtatAutomation>;
      if (typeof brut.ticks !== "number" || typeof brut.dernieresExecutions !== "object") {
        return etatVide();
      }
      return { ...etatVide(), ...brut };
    } catch {
      return etatVide();
    }
  }

  private ecrireEtat(): void {
    try {
      // Écriture atomique : temporaire + rename (jamais d'état partiel).
      const temp = `${CHEMINS.etat}.tmp`;
      fs.writeFileSync(temp, `${JSON.stringify(this.etat, null, 2)}\n`, "utf-8");
      fs.renameSync(temp, CHEMINS.etat);
    } catch {
      // Dégradation silencieuse : le prochain tick régénère l'état.
    }
  }

  /* ---------------- Définition des tâches ---------------- */

  private construireTaches(): DefinitionTache[] {
    return [
      {
        nom: "nettoyer-locks",
        cron: "*/5 * * * *",
        description:
          "Libère les locks `locké` orphelins (tâche FAIT/ANNULE ou owner sans heartbeat > 15 min)",
        executer: () => this.tacheNettoyerLocks(),
      },
      {
        nom: "rotation-log",
        cron: "0 * * * *",
        description: "Archive phase1-coord-log.md > seuil → phase1-coord-log-AAAA-MM-JJ.md",
        executer: () => this.tacheRotationLog(),
      },
      {
        nom: "synchroniser-registry",
        cron: "*/10 * * * *",
        description: "Dédoublonne les IDs, 7 colonnes, UTC forcé, purge `libre` > 1 h",
        executer: () => this.tacheSynchroniserRegistry(),
      },
      {
        nom: "generer-status",
        cron: "*/2 * * * *",
        description: "Régénère docs/coord-status.md (métriques temps réel)",
        executer: () => this.tacheGenererStatus(),
      },
      {
        nom: "sante-agents",
        cron: "*/3 * * * *",
        description: "Health check heartbeats (stale > 15 min) via scripts/coord-health.ts",
        executer: () => this.tacheSanteAgents(),
      },
      {
        nom: "nettoyer-horodatages-non-utc",
        cron: "*/15 * * * *",
        description: "Normalise les horodatages non-UTC du bus via scripts/nettoyer-horodatages-non-utc.ts",
        executer: () => this.tacheNettoyerHorodatagesNonUtc(),
      },
    ];
  }

  /* ---------------- Tâches ---------------- */

  // `*/5 * * * *` → `scripts/clean-locks.ts` (+ `--appliquer`).
  private async tacheNettoyerLocks(): Promise<ResultatTache> {
    const args = this.config.appliquerLocks ? ["--appliquer"] : [];
    const r = this.executerScript("clean-locks.ts", args);
    const resume = derniereLigne(r.sortie);
    return {
      ok: r.ok,
      ignore: false,
      detail: r.ok
        ? `clean-locks.ts ${this.config.appliquerLocks ? "(--appliquer)" : "(dry-run)"} — ${resume}`
        : `clean-locks.ts en échec — ${resume}`,
    };
  }

  private async tacheRotationLog(): Promise<ResultatTache> {
    if (!fs.existsSync(CHEMINS.log)) {
      return { ok: true, ignore: true, detail: "bus absent — rien à archiver" };
    }
    // Écriture retour (archive + réécriture du bus) : si la fenêtre `tail` est
    // saturée, le fichier est relu en entier — jamais de troncature destructrice.
    const lignes = readBusFilePourEcriture("phase1-coord-log.md");
    if (lignes.length > 0 && lignes[lignes.length - 1] === "") lignes.pop();
    if (lignes.length <= this.config.rotationSeuilLignes) {
      return {
        ok: true,
        ignore: true,
        detail: `${lignes.length} lignes ≤ seuil ${this.config.rotationSeuilLignes} — rotation inutile`,
      };
    }
    const aArchiver = lignes.slice(0, lignes.length - this.config.rotationSeuilLignes);
    const aGarder = lignes.slice(lignes.length - this.config.rotationSeuilLignes);
    const maintenant = new Date();
    const jour = maintenant.toISOString().slice(0, 10);
    let nom = `phase1-coord-log-${jour}.md`;
    let chemin = path.join(DOCS_DIR, nom);
    if (fs.existsSync(chemin)) {
      nom = `phase1-coord-log-${jour}-${maintenant.toISOString().replace(/[:.]/g, "-")}.md`;
      chemin = path.join(DOCS_DIR, nom);
    }
    await withLock(async () => {
      fs.writeFileSync(chemin, `${aArchiver.join("\n")}\n`, "utf-8");
      fs.writeFileSync(CHEMINS.log, `${aGarder.join("\n")}\n`, "utf-8");
    });
    return {
      ok: true,
      ignore: false,
      detail: `${aArchiver.length} lignes archivées dans ${nom}, ${aGarder.length} conservées`,
    };
  }

  // `*/10 * * * *` → normalisation du registre (7 colonnes, UTC, purge).
  private async tacheSynchroniserRegistry(): Promise<ResultatTache> {
    if (!fs.existsSync(CHEMINS.registre)) {
      return { ok: true, ignore: true, detail: "registre absent — rien à synchroniser" };
    }
    // Écriture retour (réécriture du registre) : fenêtre `tail` sécurisée,
    // relecture complète si saturée (60 lignes = fichier entier aujourd'hui).
    const lignes = readBusFilePourEcriture("phase1-coord-registry.md");
    const resultat = synchroniserLignes(lignes, Date.now());
    if (!resultat.modifie) {
      return {
        ok: true,
        ignore: true,
        detail: `registre déjà normalisé (${resultat.entrees} entrées, 7 colonnes, UTC)`,
      };
    }
    await withLock(async () => {
      fs.writeFileSync(CHEMINS.registre, `${resultat.lignes.join("\n")}\n`, "utf-8");
    });
    return {
      ok: true,
      ignore: false,
      detail:
        `registre synchronisé : ${resultat.doublons} doublon(s) fusionné(s), ` +
        `${resultat.purges} entrée(s) « libre » > 1 h purgée(s), ${resultat.entrees} entrées conservées`,
    };
  }

  // `*/2 * * * *` → `scripts/coord-status.ts` (métriques temps réel).
  private async tacheGenererStatus(): Promise<ResultatTache> {
    const r = this.executerScript("coord-status.ts");
    return {
      ok: r.ok,
      ignore: false,
      detail: r.ok
        ? "coord-status.ts exécuté — docs/coord-status.md régénéré"
        : `coord-status.ts en échec — ${derniereLigne(r.sortie)}`,
    };
  }

  // `*/3 * * * *` → `scripts/coord-health.ts` (heartbeats stale > 15 min).
  private async tacheSanteAgents(): Promise<ResultatTache> {
    if (!fs.existsSync(CHEMINS.registre)) {
      return { ok: true, ignore: true, detail: "registre absent — health check impossible" };
    }
    const r = this.executerScript("coord-health.ts", ["--archive-stale"]);
    const stales = (r.sortie.match(/stale/g) ?? []).length;
    const resume = derniereLigne(r.sortie);
    if (!r.ok) {
      return { ok: false, ignore: false, detail: `coord-health.ts en échec — ${resume}` };
    }
    return {
      ok: true,
      ignore: false,
      alerte: stales > 0,
      detail:
        stales > 0
          ? `coord-health.ts — ALERTE : ${stales} heartbeat(s) stale (> 15 min) — ${resume}`
          : `coord-health.ts — tous les heartbeats à jour — ${resume}`,
    };
  }

  private async tacheNettoyerHorodatagesNonUtc(): Promise<ResultatTache> {
    const r = this.executerScript("clean-timestamps.ts", ["--fix"]);
    const resume = derniereLigne(r.sortie);
    return {
      ok: r.ok,
      ignore: false,
      detail: r.ok
        ? "nettoyer-horodatages-non-utc.ts execute - " + resume
        : "nettoyer-horodatages-non-utc.ts en echec - " + resume,
    };
  }

  /* ---------------- Scripts enfant (Windows : npx.cmd) ---------------- */

  private executerScript(script: string, args: string[] = []): { ok: boolean; sortie: string } {
    const chemin = path.join(SCRIPTS_DIR, script);
    if (!fs.existsSync(chemin)) return { ok: false, sortie: `script absent : ${script}` };
    const commande = `npx.cmd tsx scripts/${script}${args.length ? " " + args.join(" ") : ""}`;
    try {
      // Windows : `npx.cmd` exige un shell, mais un tableau d'args + `shell`
      // déclenche DEP0190 → on passe une ligne de commande unique échappée.
      const sortie = execSync(commande, {
        cwd: ROOT,
        encoding: "utf-8",
        timeout: this.config.scriptTimeoutMs,
      });
      return { ok: true, sortie: String(sortie).trim() };
    } catch (e) {
      return { ok: false, sortie: String(e) };
    }
  }
}

/** Dernière ligne non vide d'une sortie de script (tranchée). */
function derniereLigne(sortie: string): string {
  const lignes = sortie.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lignes.length === 0) return "aucune sortie";
  return lignes[lignes.length - 1].slice(0, 300);
}

/* ------------------------------------------------------------------ */
/* Arrêt gracieux (SIGINT / SIGTERM)                                   */
/* ------------------------------------------------------------------ */

function installerArretGraceux(automation: CoordAutomation): void {
  let enCours = false;
  const handler = (signal: NodeJS.Signals): void => {
    if (enCours) return;
    enCours = true;
    console.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "INFO",
        task: "scheduler",
        message: `${signal} reçu — tâche en cours terminée, verrou libéré, arrêt…`,
      }),
    );
    void automation
      .arreter()
      .then(() => process.exit(0))
      .catch((e) => {
        console.error("[coord-automation] échec pendant l'arrêt :", e);
        process.exit(1);
      });
  };
  process.on("SIGINT", handler);
  process.on("SIGTERM", handler);
}

/* ------------------------------------------------------------------ */
/* CLI                                                                 */
/* ------------------------------------------------------------------ */

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const config = lireConfigEnv();
  const automation = new CoordAutomation(config);

  if (args.includes("--list") || args.includes("--lister")) {
    console.log("[coord-automation] tâches planifiées (cron UTC) :");
    for (const tache of automation.listerTaches()) {
      console.log(`  - ${tache.nom.padEnd(24)} ${tache.cron.padEnd(16)} ${tache.description}`);
    }
    return;
  }

  const argTache = args.find((a) => a.startsWith("--tache="));
  if (argTache) {
    const nom = argTache.slice("--tache=".length);
    const connue = automation.listerTaches().some((t) => t.nom === nom);
    if (!connue) {
      console.error(`[coord-automation] tâche inconnue : « ${nom} » (voir --list)`);
      process.exit(1);
    }
    const ok = await automation.executerTache(nom);
    process.exit(ok ? 0 : 1);
  }

  if (args.includes("--une-passe")) {
    await automation.unePasse();
    return;
  }

  installerArretGraceux(automation);
  await automation.demarrer();
}

// Auto-run si exécuté directement (ESM : comparaison d'URL de module).
const cheminModule = fileURLToPath(import.meta.url);
const cheminLance = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (cheminLance && cheminLance === cheminModule) {
  main().catch((e) => {
    console.error("[coord-automation] échec fatal :", e);
    process.exit(1);
  });
}
