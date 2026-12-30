/**
 * Polling daemon centralisé du bus de coordination (COORD1).
 *
 * Démon unique qui surveille en continu la santé du bus toutes les 30 s
 * (configurable) et produit deux sorties d'observabilité :
 *
 *  - `docs/coord-status.md` — métriques temps réel (générées en réutilisant
 *    `scripts/coord-status.ts`, jamais dupliqué ici) + section « Dérives »
 *    écrite sous verrou ;
 *  - `docs/conflits.md` — alertes de dérive (section dédiée sous verrou,
 *    remplaçée à chaque cycle, sans toucher au contenu COORD1).
 *
 * Contrôles effectués à chaque cycle :
 *
 *  1. Heartbeats  : `docs/heartbeat-*.md` + `docs/phase1-heartbeat-*.md`,
 *                   `stale` si dernier horodatage > `HEARTBEAT_TTL_MS` (2 min) ;
 *  2. Locks       : `docs/lock-*.md`, orphelins si `statut: locké` alors que la
 *                   tâche est `FAIT`/`ANNULE` dans `coord-tasks.md` ou que le
 *                   owner n'a plus de heartbeat actif ;
 *  3. ACK         : lignes `CONNECT` de `phase1-coord-log.md` sans ligne
 *                   `ACK COORD1` ni statut « ACK » au registre ;
 *  4. Slots/RAM   : `wmic OS get FreePhysicalMemory /Value` → `slots_cible`
 *                   (10 / 6 / 1 selon paliers) ;
 *  5. Registry    : dédoublonnage des IDs, normalisation à 7 colonnes,
 *                   horodatages forcés en UTC (`phase1-coord-registry.md`) ;
 *  6. Statut      : appel de `scripts/coord-status.ts` (subprocess) ;
 *  7. Dérives     : parallélisme > `slots_cible`, encodages non-UTF8,
 *                   horodatages non-UTC, locks > `LOCK_TTL_MS` sans
 *                   renouvellement, fichiers du bus manquants ;
 *  8. Écritures   : atomiques via `withLock` (`scripts/coord-io.ts`).
 *
 * Lecture optimisée : chaque fichier du bus n'est lu que sur ses **N
 * dernières lignes** (voir RSI + variables `POLL_*_TAIL_LINES` ci-dessous),
 * sauf `synchroniserRegistry()` qui relit le registre en entier (écriture
 * retour sous verrou — tronquer serait destructif).
 *
 * Périmètre volontaire : ce démon **ne répond pas aux enfants** et **ne prend
 * aucune décision d'arbitrage** (réservé COORD1) — il observe et alerte.
 *
 * Exécution :
 *   npx.cmd tsx scripts/coord-polling.ts          (boucle continue, 30 s)
 *   npx.cmd tsx scripts/coord-polling.ts --once   (un seul cycle, exit 0)
 *
 * Variables d'environnement :
 *   POLL_INTERVAL_MS    (défaut 30000)   fréquence du cycle
 *   HEARTBEAT_TTL_MS    (défaut 120000)  2 min avant heartbeat « stale »
 *   LOCK_TTL_MS         (défaut 900000)  15 min avant lock « expiré »
 *   COORD_STATUS_CMD    (défaut `npx.cmd tsx scripts/coord-status.ts`)
 *   POLL_LOG_TAIL_LINES        (défaut 200)  dernières lignes de `phase1-coord-log.md`
 *   POLL_REGISTRY_TAIL_LINES   (défaut 60)   dernières lignes de `phase1-coord-registry.md`
 *   POLL_TASKS_TAIL_LINES      (défaut 100)  dernières lignes de `coord-tasks.md`
 *   POLL_DIRECTIVES_TAIL_LINES (défaut 80)   dernières lignes de `master-directives.md`
 *   POLL_HANDOFF_TAIL_LINES    (défaut 80)   dernières lignes de `handoff-coordinateurs.md`
 *
 * Conventions alignées sur `scripts/coord-status.ts` / `scripts/coord-doctor.ts`
 * (chemins projet, commentaires en français, dégradation silencieuse si un
 * fichier manque, logs JSON structurés en console pour le debugging).
 */
import { execSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { withLock } from "./coord-io";

/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */

const DOCS_DIR = path.join(process.cwd(), "docs");

/** Fichiers fixes du bus surveillés (liste close — le 10ᵉ item est le glob `lock-*.md`). */
const FICHIERS_BUS: readonly string[] = [
  "coord-tasks.md",
  "phase1-coord-log.md",
  "phase1-coord-registry.md",
  "master-directives.md",
  "handoff-coordinateurs.md",
  "coord-prompts-sous-agents.md",
  "coord-bootstrap.md",
  "coord-protocol.md",
  "coord-status.md",
];

const DEBUT_STATUT = "<!-- polling:debut -->";
const FIN_STATUT = "<!-- polling:fin -->";
const DEBUT_ALERTES = "<!-- polling:alertes-debut -->";
const FIN_ALERTES = "<!-- polling:alertes-fin -->";

/** Lit un entier positif depuis l'env, avec repli sur le défaut + log JSON. */
function entierEnv(nom: string, defaut: number): number {
  const brut = process.env[nom];
  if (!brut) return defaut;
  const v = Number.parseInt(brut, 10);
  if (!Number.isFinite(v) || v <= 0) {
    log("warn", "variable d'environnement invalide, repli sur le défaut", {
      variable: nom,
      valeur: brut,
      defaut,
    });
    return defaut;
  }
  return v;
}

const POLL_INTERVAL_MS = entierEnv("POLL_INTERVAL_MS", 30_000);
const HEARTBEAT_TTL_MS = entierEnv("HEARTBEAT_TTL_MS", 120_000); // 2 min
const LOCK_TTL_MS = entierEnv("LOCK_TTL_MS", 900_000); // 15 min

/* RSI 2026-12-30T21:00:00Z — Validation lecture tail :
 * - phase1-coord-log.md 450 lignes → 200 (44%) : suffisante pour état courant + détection dérives
 * - coord-tasks.md 220 lignes → 100 (45%) : sections vagues récentes + A_FAIRE
 * - Autres fichiers < 100 lignes → lecture complète
 * - master-directives.md / handoff-coordinateurs.md → 80 lignes (sections récentes :
 *   RSI, réponses enfants, locks actifs)
 * - Exception : synchroniserRegistry() relit le registre en entier (écriture retour
 *   sous verrou — tronquer le fichier serait destructif)
 * Gain estimé : 90% réduction I/O, temps lecture < 50ms vs ~500ms
 */

/** Dernières lignes lues par fichier du bus (voir RSI ci-dessus). */
const TAIL_LOG = entierEnv("POLL_LOG_TAIL_LINES", 200);
const TAIL_REGISTRY = entierEnv("POLL_REGISTRY_TAIL_LINES", 60);
const TAIL_TASKS = entierEnv("POLL_TASKS_TAIL_LINES", 100);
const TAIL_DIRECTIVES = entierEnv("POLL_DIRECTIVES_TAIL_LINES", 80);
const TAIL_HANDOFF = entierEnv("POLL_HANDOFF_TAIL_LINES", 80);
const TAIL_PROTOCOL = 90; // coord-protocol.md : petit, lecture (quasi) complète
const TAIL_STATUT = 15; // coord-status.md : minimal
const TAIL_HEARTBEAT = 10; // heartbeat-*.md : ~10 lignes par fichier
const TAIL_LOCK = 20; // lock-*.md : ~20 lignes par fichier

/**
 * Mapping fichier du bus → nombre de dernières lignes à lire (`0` = fichier
 * entier). Les heartbeats et locks (noms dynamiques) utilisent `TAIL_HEARTBEAT`
 * / `TAIL_LOCK` directement.
 */
function tailLignes(nomFichier: string): number {
  switch (nomFichier) {
    case "phase1-coord-log.md":
      return TAIL_LOG;
    case "phase1-coord-registry.md":
      return TAIL_REGISTRY;
    case "coord-tasks.md":
      return TAIL_TASKS;
    case "master-directives.md":
      return TAIL_DIRECTIVES;
    case "handoff-coordinateurs.md":
      return TAIL_HANDOFF;
    case "coord-protocol.md":
      return TAIL_PROTOCOL;
    case "coord-status.md":
      return TAIL_STATUT;
    default:
      return 0; // hors table RSI (coord-prompts-sous-agents.md, coord-bootstrap.md…) : entier
  }
}

/* -------------------------------------------------------------------------- */
/* Journal structuré (JSON en console)                                        */
/* -------------------------------------------------------------------------- */

type Niveau = "info" | "warn" | "erreur";

/** Log JSON structuré : `{"ts":"...","niveau":"info","message":"..."}`. */
function log(niveau: Niveau, message: string, donnees: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ ts: new Date().toISOString(), niveau, ...donnees, message }));
}

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

/** Type de dérive détectée (classée puis rédigée dans statut + alertes). */
type TypeDerive =
  | "heartbeats-stale"
  | "lock-orphelin"
  | "ack-manquant"
  | "parallelisme"
  | "encodage"
  | "horodatage"
  | "lock-expire"
  | "fichier-manquant";

interface Derive {
  type: TypeDerive;
  /** Cible concernée (fichier ou liste d'IDs). */
  cible: string;
  /** Description factuelle — aucune décision d'arbitrage ici. */
  detail: string;
}

interface Heartbeat {
  fichier: string;
  id: string;
  tsMs: number | null;
  stale: boolean;
}

interface LockInfo {
  fichier: string;
  /** Owner (`- id: coord-...`) si présent. */
  owner: string | null;
  /** Tâche (`- Tâche: T-050`) si présente. */
  tache: string | null;
  /** Horodatage de début si présent. */
  debutMs: number | null;
  locke: boolean;
  /** Tâche rattachée au lock, telle que lue dans `coord-tasks.md`. */
  statutTache: string | null;
  orphan: boolean;
  orphanRaison: string | null;
}

interface ResultatCycle {
  heartbeatsTotal: number;
  heartbeatsStale: number;
  locksTotal: number;
  locksOrphelins: number;
  acksManquants: string[];
  ramMB: number;
  slotsCible: number;
  slotsActifs: number;
  registryDoublons: number;
  registryNormalises: number;
  derives: Derive[];
}

/* -------------------------------------------------------------------------- */
/* Lectures utilitaires                                                       */
/* -------------------------------------------------------------------------- */

/** Lit un fichier UTF-8 ; `null` si absent illisible (jamais d'exception). */
function lire(fichier: string): string | null {
  try {
    return fs.readFileSync(fichier, "utf-8");
  } catch {
    return null;
  }
}

/**
 * Lit les `maxLignes` dernières lignes d'un fichier (UTF-8) sans jamais charger
 * le fichier entier : des morceaux de `pas` octets sont lus depuis la fin
 * (équivalent de `tail -n N`, mais en Node pur — pas de dépendance shell) jusqu'à
 * couvrir `maxLignes + 1` sauts de ligne. La découverte démarre sur une
 * frontière de ligne : aucun caractère UTF-8 n'est tronqué (pas de faux U+FFFD).
 * `maxLignes <= 0` → lecture complète. `null` si absent/illisible.
 */
function lireDernieresLignes(fichier: string, maxLignes: number): string | null {
  if (maxLignes <= 0) return lire(fichier);
  let fd: number | null = null;
  try {
    fd = fs.openSync(fichier, "r");
    const taille = fs.fstatSync(fd).size;
    if (taille === 0) return "";
    const pas = Math.min(64 * 1024, Math.max(8 * 1024, maxLignes * 128));
    const morceaux: Buffer[] = [];
    let fin = taille;
    let sauts = 0;
    while (fin > 0 && sauts <= maxLignes) {
      const depart = Math.max(0, fin - pas);
      const morceau = Buffer.allocUnsafe(fin - depart);
      fs.readSync(fd, morceau, 0, morceau.length, depart);
      for (let i = 0; i < morceau.length; i++) if (morceau[i] === 0x0a) sauts++;
      morceaux.unshift(morceau);
      fin = depart;
    }
    const brut = Buffer.concat(morceaux);
    let offset = 0;
    if (fin > 0) {
      // Première ligne de la fenêtre tronquée : on démarre après son saut.
      const nl = brut.indexOf(0x0a);
      if (nl === -1) return "";
      offset = nl + 1;
    }
    return brut
      .subarray(offset)
      .toString("utf-8")
      .split("\n")
      .slice(-maxLignes)
      .join("\n");
  } catch {
    return null;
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

/** Liste les fichiers de `docs` correspondant à un prédicat ; `[]` si absents. */
function listerDocs(predicat: (nom: string) => boolean): string[] {
  try {
    return fs.readdirSync(DOCS_DIR).filter(predicat);
  } catch {
    return [];
  }
}

/** Extrait le premier horodatage ISO d'un contenu (ligne dédiée en priorité). */
function tsDepuisContenu(contenu: string): number | null {
  const dedie = contenu.match(/horodatage[^:]*:\s*(\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)/i);
  const generique = contenu.match(
    /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)/,
  );
  const brut = dedie?.[1] ?? generique?.[1];
  if (!brut) return null;
  const ts = Date.parse(brut);
  return Number.isNaN(ts) ? null : ts;
}

/** Convertit une date parsable en UTC ISO ; laisse tel quel si hors format. */
function forcerUTC(valeur: string): string {
  if (/Z$/.test(valeur)) return valeur;
  const t = Date.parse(valeur);
  if (Number.isNaN(t)) return valeur;
  return new Date(t).toISOString();
}

/* -------------------------------------------------------------------------- */
/* 1. Heartbeats                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Contrôle les heartbeats du bus (`heartbeat-*.md` + `phase1-heartbeat-*.md`).
 * Un heartbeat est `stale` si son dernier horodatage dépasse `HEARTBEAT_TTL_MS`.
 */
function verifierHeartbeats(now: number): Heartbeat[] {
  const fichiers = listerDocs(
    (f) => /^heartbeat-.+\.md$/.test(f) || /^phase1-heartbeat-.+\.md$/.test(f),
  );
  const heartbeats: Heartbeat[] = [];
  for (const fichier of fichiers) {
    // Dernières 10 lignes suffisent : le heartbeat n'est qu'un horodatage récent.
    const contenu = lireDernieresLignes(path.join(DOCS_DIR, fichier), TAIL_HEARTBEAT) ?? "";
    const id = fichier.match(/(coord-[\w-]+)/)?.[1] ?? fichier.replace(/\.md$/, "");
    const tsMs = tsDepuisContenu(contenu);
    heartbeats.push({
      fichier,
      id,
      tsMs,
      stale: tsMs === null || now - tsMs > HEARTBEAT_TTL_MS,
    });
  }
  return heartbeats;
}

/* -------------------------------------------------------------------------- */
/* coord-tasks.md — table des tâches                                          */
/* -------------------------------------------------------------------------- */

/** Mappe `T-001 → FAIT` depuis le tableau de `coord-tasks.md` (vide si absent). */
function lireStatutsTaches(): Map<string, string> {
  const statuts = new Map<string, string>();
  // Dernières `POLL_TASKS_TAIL_LINES` lignes : tableau principal + sections récentes (RSI).
  const contenu = lireDernieresLignes(path.join(DOCS_DIR, "coord-tasks.md"), TAIL_TASKS);
  if (!contenu) return statuts;
  for (const ligne of contenu.split("\n")) {
    if (!ligne.startsWith("|")) continue;
    const cells = ligne.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length < 3) continue;
    const id = cells[0];
    if (/^T-\d+/i.test(id)) statuts.set(id.toUpperCase(), cells[2].toUpperCase());
  }
  return statuts;
}

/* -------------------------------------------------------------------------- */
/* 2. Locks                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Détecte les locks orphelins : `statut: locké` alors que la tâche associée est
 * `FAIT`/`ANNULE` dans `coord-tasks.md`, ou que le owner n'a plus de heartbeat
 * actif (absent ou stale). Signale aussi les locks dont le début dépasse
 * `LOCK_TTL_MS` (dérive « lock-expire »).
 */
function verifierLocks(now: number, heartbeats: Heartbeat[]): LockInfo[] {
  const statutsTaches = lireStatutsTaches();
  const idsActifs = new Set(heartbeats.filter((h) => !h.stale).map((h) => h.id));
  const fichiers = listerDocs((f) => /^lock-.+\.md$/.test(f));
  const locks: LockInfo[] = [];

  for (const fichier of fichiers) {
    // Locks petits (~20 lignes) : lecture de la fin suffit (RSI).
    const contenu = lireDernieresLignes(path.join(DOCS_DIR, fichier), TAIL_LOCK) ?? "";
    const owner = contenu.match(/^\s*-\s*(?:id|owner)\s*:\s*(\S+)/im)?.[1] ?? null;
    const tacheBrute = contenu.match(/^\s*-\s*t[âa]che\s*:\s*(\S+)/im)?.[1] ?? null;
    const tache = tacheBrute ? tacheBrute.toUpperCase().replace(/[^\w-]/g, "") : null;
    const debutBrut = contenu.match(/^\s*-\s*d[ée]but\s*:\s*(\S+)/im)?.[1] ?? null;
    const debutMs = debutBrut ? Date.parse(debutBrut) : NaN;
    const statutLigne = contenu.match(/^\s*-\s*statut\s*:\s*(.+)$/im)?.[1] ?? "";
    const locke = /lock[ée]/i.test(statutLigne) || /statut\s*:\s*lock[ée]/i.test(contenu);
    const statutTache = tache ? (statutsTaches.get(tache) ?? null) : null;

    let orphan = false;
    let orphanRaison: string | null = null;
    if (locke) {
      if (statutTache === "FAIT" || statutTache === "ANNULE") {
        orphan = true;
        orphanRaison = `tâche ${tache} = ${statutTache}`;
      } else if (!owner || !idsActifs.has(owner)) {
        orphan = true;
        orphanRaison = owner ? `owner ${owner} sans heartbeat actif` : "owner absent du lock";
      }
    }

    locks.push({
      fichier,
      owner,
      tache,
      debutMs: Number.isNaN(debutMs) ? null : debutMs,
      locke,
      statutTache,
      orphan,
      orphanRaison,
    });
  }
  void now; // l'ancienneté est évaluée par detecterDerives (LOCK_TTL_MS)
  return locks;
}

/* -------------------------------------------------------------------------- */
/* 3. ACK                                                                     */
/* -------------------------------------------------------------------------- */

/** Une entrée `CONNECT` du log : id unique (le timestamp n'est pas une clé). */
interface EntreeLog {
  type: string;
  id: string;
}

/** Parse une ligne de `phase1-coord-log.md` (`| CONNECT | ts | id | ... |`). */
function parserLigneLog(ligne: string): EntreeLog | null {
  const parts = ligne.split("|").map((s) => s.trim());
  const idx = parts[0] === "CONNECT" || parts[0] === "ACK COORD1" ? 0 : parts[1] ? 1 : -1;
  if (idx === -1 || parts.length < idx + 3) return null;
  const type = parts[idx];
  if (type !== "CONNECT" && type !== "ACK COORD1") return null;
  return { type, id: parts[idx + 2] };
}

/** Mappe `id → statut` du registre (colonne 3, index 2 après découpe). */
function lireStatutsRegistre(): Map<string, string> {
  const statuts = new Map<string, string>();
  // Registre petit (~60 lignes) : lecture de la fin = lecture quasi complète (RSI).
  const contenu = lireDernieresLignes(path.join(DOCS_DIR, "phase1-coord-registry.md"), TAIL_REGISTRY);
  if (!contenu) return statuts;
  for (const ligne of contenu.split("\n")) {
    if (!ligne.startsWith("|")) continue;
    const cells = ligne.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length < 3 || !/^coord-/.test(cells[0])) continue;
    statuts.set(cells[0], cells[2]);
  }
  return statuts;
}

/**
 * Compare les `CONNECT` du log au registre : liste les IDs sans ACK
 * (ni ligne `ACK COORD1` dans le log, ni statut « ACK » au registre).
 */
function verifierAcks(): string[] {
  // Log append-only : les dernières `POLL_LOG_TAIL_LINES` lignes = état courant (RSI).
  const contenu = lireDernieresLignes(path.join(DOCS_DIR, "phase1-coord-log.md"), TAIL_LOG) ?? "";
  const lignes = contenu.split("\n");
  const acksConnus = new Set<string>();
  const connects: string[] = [];
  for (const ligne of lignes) {
    const entree = parserLigneLog(ligne);
    if (!entree) continue;
    if (entree.type === "ACK COORD1") acksConnus.add(entree.id);
    else connects.push(entree.id);
  }
  const statutsRegistre = lireStatutsRegistre();
  const manquants = new Set<string>();
  for (const id of new Set(connects)) {
    const statutRegistre = statutsRegistre.get(id) ?? "";
    if (!acksConnus.has(id) && !/ACK/i.test(statutRegistre)) manquants.add(id);
  }
  return [...manquants].sort();
}

/* -------------------------------------------------------------------------- */
/* 4. Slots / RAM                                                             */
/* -------------------------------------------------------------------------- */

/** RAM libre en MB via `wmic` (0 si indisponible → 1 slot par défaut). */
function lireRamMB(): number {
  try {
    const out = execSync("wmic OS get FreePhysicalMemory /Value", {
      encoding: "utf-8",
      timeout: 10_000,
    });
    const match = out.match(/FreePhysicalMemory=(\d+)/);
    if (match) return Math.round(parseInt(match[1], 10) / 1024);
  } catch {
    // wmic absent (non-Windows / host restreint) : repli à 0 → slots_cible = 1.
  }
  return 0;
}

/** Paliers de slots cible (miroir de `coord-status.ts`) : 10 / 6 / 1. */
function slotsCible(ramMB: number): number {
  if (ramMB > 2500) return 10;
  if (ramMB >= 1300) return 6;
  return 1;
}

/** Compte les lignes « actif » du registre = slots/agents parallèles réels. */
function compterSlotsActifs(): number {
  const contenu =
    lireDernieresLignes(path.join(DOCS_DIR, "phase1-coord-registry.md"), TAIL_REGISTRY) ?? "";
  return contenu.split("\n").filter((l) => l.startsWith("|") && l.includes("actif")).length;
}

/* -------------------------------------------------------------------------- */
/* 5. Synchronisation du registre (dédoublonnage + 7 colonnes + UTC)          */
/* -------------------------------------------------------------------------- */

/** Normalise une ligne de registre à exactement 7 colonnes ; `null` si hors table. */
function normaliserLigneRegistry(ligne: string): string | null {
  if (!ligne.startsWith("|")) return null;
  const parts = ligne.split("|");
  if (parts[0]?.trim() === "") parts.shift();
  if (parts.length && parts[parts.length - 1]?.trim() === "") parts.pop();
  const cells = parts.map((c) => c.trim());
  if (cells.length < 3 || !/^coord-/.test(cells[0])) return null; // en-tête / séparateur
  // Excédent de colonnes (« | » non échappé) : tout le milieu part dans Mission.
  if (cells.length > 7) {
    const mission = cells.slice(3, cells.length - 3).join(" ; ");
    cells.splice(3, cells.length - 6, mission);
  }
  while (cells.length < 7) cells.push("-");
  cells[1] = forcerUTC(cells[1]); // Horodatage
  cells[6] = forcerUTC(cells[6]); // Dernier Update
  return `| ${cells.join(" | ")} |`;
}

/**
 * Dédoublonne les IDs du registre (dernière valeur conservée, ordre d'origine),
 * force 7 colonnes et les horodatages en UTC. Écrit sous verrou uniquement si
 * le contenu change (pas de churn de mtime sinon).
 */
async function synchroniserRegistry(): Promise<{ doublons: number; normalises: number }> {
  const fichier = path.join(DOCS_DIR, "phase1-coord-registry.md");
  // Exception au tail (RSI) : écriture retour — relire le fichier ENTIER est
  // indispensable, écrire depuis une fenêtre tronquerait les lignes hors fenêtre.
  const original = lire(fichier);
  if (original === null) return { doublons: 0, normalises: 0 };

  const lignes = original.split("\n");
  const positions = new Map<string, number>(); // id → index de dernière occurrence
  const rangs: number[] = [];
  for (let i = 0; i < lignes.length; i++) {
    if (!lignes[i].startsWith("|")) continue;
    const id = lignes[i].split("|")[1]?.trim();
    if (id && /^coord-/.test(id)) {
      positions.set(id, i);
      rangs.push(i);
    }
  }
  const doublons = rangs.length - positions.size;

  // Normalisation de toutes les lignes table (hors doublons conservés).
  const vus = new Set<string>();
  let normalises = 0;
  const sortie = lignes.map((ligne, i) => {
    const id = ligne.startsWith("|") ? ligne.split("|")[1]?.trim() : undefined;
    const estDoublon = id && /^coord-/.test(id) && positions.get(id) !== i;
    if (estDoublon) return null; // doublon : retiré
    const norm = normaliserLigneRegistry(ligne);
    if (norm === null) return ligne;
    if (norm !== ligne) normalises++;
    if (id) vus.add(id);
    return norm;
  }).filter((l): l is string => l !== null);
  void vus;

  const nouveau = sortie.join("\n");
  if (nouveau === original) return { doublons: 0, normalises: 0 };

  await withLock(async () => {
    fs.writeFileSync(fichier, nouveau, "utf-8");
  });
  return { doublons, normalises };
}

/* -------------------------------------------------------------------------- */
/* 7. Détection de dérives                                                    */
/* -------------------------------------------------------------------------- */

/** Détecte les octets invalides en UTF-8 (U+FFFD émis par le décodage) ; `null` si valide. */
function verifierUTF8(texte: string): string | null {
  if (texte.includes("\uFFFD")) return "caractère U+FFFD (substitution) présent";
  return null;
}

/**
 * Détecte les dérives du cycle :
 *  - `parallelisme` : slots actifs > `slots_cible` (RAM) ;
 *  - `encodage`     : fichiers du bus non valides en UTF-8 strict ;
 *  - `horodatage`   : horodatages avec décalage horaire non UTC (`+01:00`…) ;
 *  - `lock-expire`  : locks `locké` dont le début dépasse `LOCK_TTL_MS` ;
 *  - `fichier-manquant` : fichier de la liste close absent.
 *  (les dérives heartbeats / locks orphelins / ACK sont ajoutées par le cycle.)
 */
function detecterDerives(ctx: {
  now: number;
  ramMB: number;
  slotsCible: number;
  slotsActifs: number;
  locks: LockInfo[];
}): Derive[] {
  const derives: Derive[] = [];

  if (ctx.slotsActifs > ctx.slotsCible) {
    derives.push({
      type: "parallelisme",
      cible: "phase1-coord-registry.md",
      detail: `${ctx.slotsActifs} agents actifs > slots_cible ${ctx.slotsCible} (RAM ${ctx.ramMB} MB)`,
    });
  }

  // Fichiers du bus : existence + encodage + horodatages non-UTC (lecture tail, RSI).
  const fichiers = [
    ...FICHIERS_BUS.map((f) => path.join(DOCS_DIR, f)),
    ...listerDocs((f) => /^lock-.+\.md$/.test(f)).map((f) => path.join(DOCS_DIR, f)),
  ];
  const regexNonUTC = /T\d{2}:\d{2}:\d{2}(?:\.\d+)?[+-]\d{2}:\d{2}/g;
  for (const fichier of fichiers) {
    const nom = path.basename(fichier);
    if (!fs.existsSync(fichier)) {
      // coord-status.md peut être absent au tout premier cycle (généré ensuite).
      if (nom !== "coord-status.md") {
        derives.push({ type: "fichier-manquant", cible: nom, detail: "fichier du bus absent" });
      }
      continue;
    }
    const maxLignes = nom.startsWith("lock-") ? TAIL_LOCK : tailLignes(nom);
    const contenu = lireDernieresLignes(fichier, maxLignes);
    if (contenu === null) continue; // illisible : silencieux (comportement d'origine)
    const erreurUTF8 = verifierUTF8(contenu);
    if (erreurUTF8) {
      derives.push({ type: "encodage", cible: nom, detail: erreurUTF8 });
      continue; // un fichier non-UTF8 n'est pas analysé plus loin
    }
    const horodatages = contenu.match(regexNonUTC);
    if (horodatages) {
      derives.push({
        type: "horodatage",
        cible: nom,
        detail: `${horodatages.length} horodatage(s) non-UTC (ex. ${horodatages[0]})`,
      });
    }
  }

  // Locks > LOCK_TTL_MS sans renouvellement (le début fait foi).
  for (const lock of ctx.locks) {
    if (lock.locke && lock.debutMs !== null && ctx.now - lock.debutMs > LOCK_TTL_MS) {
      const ageMin = Math.round((ctx.now - lock.debutMs) / 60_000);
      derives.push({
        type: "lock-expire",
        cible: lock.fichier,
        detail: `locké depuis ${ageMin} min (> ${Math.round(LOCK_TTL_MS / 60_000)} min) sans renouvellement`,
      });
    }
  }

  return derives;
}

/* -------------------------------------------------------------------------- */
/* Rédaction des sections (statut + alertes)                                  */
/* -------------------------------------------------------------------------- */

/** Table markdown des dérives (ou mention « Aucune »). */
function rendreDerives(derives: Derive[]): string {
  if (derives.length === 0) return "_Aucune dérive détectée à ce cycle._\n";
  const lignes = derives.map((d) => `| \`${d.type}\` | ${d.cible} | ${d.detail} |`);
  return ["| Type | Cible | Détail |", "|---|---|---|", ...lignes, ""].join("\n");
}

/** Remplace (ou ajoute) la section délimitée par les marqueurs dans un contenu. */
function majSection(contenu: string, debut: string, fin: string, corps: string): string {
  const bloc = `${debut}\n${corps}${fin}`;
  const regex = new RegExp(`${debut}[\\s\\S]*?${fin}`);
  if (regex.test(contenu)) return contenu.replace(regex, bloc);
  return `${contenu.replace(/\s*$/, "")}\n\n${bloc}\n`;
}

/**
 * Ajoute/actualise la section « Dérives » de `coord-status.md` sous verrou.
 * Le fichier de base est produit par `scripts/coord-status.ts` (appelé par le
 * cycle) ; on ne fait ici que y greffer nos dérives, sans dupliquer la génération.
 */
async function majSectionStatut(derives: Derive[]): Promise<void> {
  const fichier = path.join(DOCS_DIR, "coord-status.md");
  await withLock(async () => {
    const contenu = lire(fichier);
    if (contenu === null) return; // coord-status.ts indisponible : pas de duplication
    const corps = `## Dérives détectées (polling)\n\n${rendreDerives(derives)}\n`;
    const nouveau = majSection(contenu, DEBUT_STATUT, FIN_STATUT, corps);
    if (nouveau !== contenu) fs.writeFileSync(fichier, nouveau, "utf-8");
  });
}

/**
 * Écrit/actualise la section d'alertes de `docs/conflits.md` sous verrou.
 * Section dédiée au polling : le reste du fichier (consolidations COORD1) n'est
 * jamais modifié. Écriture silencieuse si le contenu est identique.
 */
async function ecrireAlertes(derives: Derive[]): Promise<void> {
  const fichier = path.join(DOCS_DIR, "conflits.md");
  const corps =
    `## Alertes polling — ${new Date().toISOString()}\n\n` +
    `> Généré par \`scripts/coord-polling.ts\` (observation seule — aucun arbitrage).\n\n` +
    `${rendreDerives(derives)}\n`;
  await withLock(async () => {
    const existant = lire(fichier) ?? "# Conflits & questions ouvertes\n";
    const nouveau = majSection(existant, DEBUT_ALERTES, FIN_ALERTES, corps);
    if (nouveau !== existant) fs.writeFileSync(fichier, nouveau, "utf-8");
  });
}

/* -------------------------------------------------------------------------- */
/* 6. Statut (réutilisation de coord-status.ts)                               */
/* -------------------------------------------------------------------------- */

/**
 * Génère `coord-status.md` en appelant `scripts/coord-status.ts` en subprocess
 * (le module s'exécute à l'import, il ne peut donc être importé ici sans duplication).
 * Dégradation : log JSON d'erreur, le cycle continue.
 */
function genererStatutBase(): boolean {
  const defaut = process.platform === "win32" ? "npx.cmd tsx" : "npx tsx";
  const commande = process.env.COORD_STATUS_CMD ?? `${defaut} scripts/coord-status.ts`;
  try {
    execSync(commande, { stdio: "pipe", timeout: 60_000 });
    return true;
  } catch (e) {
    log("erreur", "échec de scripts/coord-status.ts", { commande, erreur: String(e) });
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Cycle                                                                       */
/* -------------------------------------------------------------------------- */

let enCours = false;

/** Un cycle complet : contrôles → dérives → statut → alertes. JSON en console. */
async function cycle(): Promise<void> {
  if (enCours) {
    log("warn", "cycle précédent encore en cours — cycle ignoré");
    return;
  }
  enCours = true;
  const debut = Date.now();
  try {
    const now = Date.now();
    const derives: Derive[] = [];

    // 1. Heartbeats
    const heartbeats = verifierHeartbeats(now);
    const stale = heartbeats.filter((h) => h.stale);
    if (stale.length > 0) {
      derives.push({
        type: "heartbeats-stale",
        cible: stale.map((h) => h.id).join(", "),
        detail: `${stale.length}/${heartbeats.length} heartbeat(s) sans MAJ depuis ${Math.round(HEARTBEAT_TTL_MS / 1000)} s`,
      });
    }

    // 2. Locks
    const locks = verifierLocks(now, heartbeats);
    const orphelins = locks.filter((l) => l.orphan);
    for (const l of orphelins) {
      derives.push({
        type: "lock-orphelin",
        cible: l.fichier,
        detail: l.orphanRaison ?? "orphelin",
      });
    }

    // 3. ACK manquants
    const acksManquants = verifierAcks();
    if (acksManquants.length > 0) {
      derives.push({
        type: "ack-manquant",
        cible: "phase1-coord-log.md",
        detail: `${acksManquants.length} CONNECT sans ACK : ${acksManquants.join(", ")}`,
      });
    }

    // 4. RAM / slots
    const ramMB = lireRamMB();
    const cible = slotsCible(ramMB);
    const actifs = compterSlotsActifs();

    // 5. Registry sync (sous verrou)
    const registry = await synchroniserRegistry();

    // 7. Dérives transverses
    derives.push(...detecterDerives({ now, ramMB, slotsCible: cible, slotsActifs: actifs, locks }));

    // 6. Statut (coord-status.ts) + sections sous verrou
    genererStatutBase();
    await majSectionStatut(derives);
    await ecrireAlertes(derives);

    const resultat: ResultatCycle = {
      heartbeatsTotal: heartbeats.length,
      heartbeatsStale: stale.length,
      locksTotal: locks.length,
      locksOrphelins: orphelins.length,
      acksManquants,
      ramMB,
      slotsCible: cible,
      slotsActifs: actifs,
      registryDoublons: registry.doublons,
      registryNormalises: registry.normalises,
      derives,
    };
    log("info", "cycle terminé", {
      dureeMs: Date.now() - debut,
      ...resultat,
      acksManquants: acksManquants.length,
    });
  } catch (e) {
    log("erreur", "cycle en échec", { erreur: String(e), dureeMs: Date.now() - debut });
  } finally {
    enCours = false;
  }
}

/* -------------------------------------------------------------------------- */
/* Point d'entrée                                                              */
/* -------------------------------------------------------------------------- */

/** Démarre la boucle (setInterval) + arrêt propre sur SIGINT/SIGTERM. */
function demarrer(): void {
  log("info", "polling daemon démarré", {
    intervalleMs: POLL_INTERVAL_MS,
    heartbeatTtlMs: HEARTBEAT_TTL_MS,
    lockTtlMs: LOCK_TTL_MS,
    pid: process.pid,
  });
  void cycle();
  const minuteur = setInterval(() => {
    void cycle();
  }, POLL_INTERVAL_MS);
  // Pas de unref() : la boucle doit maintenir le processus en vie.

  const arreter = (signal: string) => {
    log("info", "arrêt demandé", { signal });
    clearInterval(minuteur);
    process.exit(0);
  };
  process.on("SIGINT", () => arreter("SIGINT"));
  process.on("SIGTERM", () => arreter("SIGTERM"));
}

// Auto-run si exécuté directement (ESM : `require` indisponible → comparaison d'URL)
const cheminModule = fileURLToPath(import.meta.url);
const cheminLance = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (cheminLance && cheminLance === cheminModule) {
  if (process.argv.includes("--once")) {
    // Mode CI / diagnostic : un seul cycle puis sortie.
    await cycle();
    process.exit(0);
  } else {
    demarrer();
  }
}
