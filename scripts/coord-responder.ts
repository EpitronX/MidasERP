/**
 * Daemon Auto-Répondeur du bus de coordination (COORD1).
 *
 * Cycle configurable (défaut 60 s). Observe les fichiers du bus et répond
 * automatiquement aux patterns standards, sans jamais arbitrer :
 *
 *   - CONNECT … BOOTSTRAP          → ACK connexion
 *   - REPORT … TASK_COMPLETE        → GO tâche suivante (chaîne connue)
 *   - QUESTION … Q-ROUTINE-XX       → ACK + réponse template
 *   - HEARTBEAT_MISSING (registry)  → marque VEILLE
 *   - LOCK_EXPIRED (lock > 30 min)  → purge via clean-locks --appliquer
 *   - TASK COORD1→ID                → surveillance timeout (> 2 h sans REPORT)
 *
 * Les exceptions (ESCALADE_P1, Q-PARENT-, QA_FAIL, LOCK_CONFLICT > 30 min,
 * enfant CRASH, parallélisme > 2× slots_cible, pattern inconnu) sont signalées
 * à COORD1 (alerte) et ne reçoivent aucune réponse.
 *
 * Sorties : JSON structuré sur stdout + `docs/coord-responder.log` /
 * `docs/coord-responder.err.log`. Arrêt gracieux sur SIGINT/SIGTERM.
 *
 * Exécution :
 *   npx.cmd tsx scripts/coord-responder.ts          (boucle, 60 s)
 *   npx.cmd tsx scripts/coord-responder.ts --once   (un seul cycle)
 *
 * Variables d'environnement :
 *   RESPONDER_INTERVAL_MS  (défaut 60000)  fréquence du cycle
 *   RESPONDER_LOG_TAIL     (défaut 100)    dernières lignes de phase1-coord-log.md
 *   HEARTBEAT_MISSING_MS   (défaut 120000) seuil heartbeat manquant
 *   LOCK_EXPIRED_MS        (défaut 1800000) seuil lock expiré
 *   TASK_TIMEOUT_MS        (défaut 7200000) seuil timeout tâche
 */
import { execSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { withLock } from "./coord-io";

const ROOT = process.cwd();
const DOCS_DIR = path.join(ROOT, "docs");
const LOG_FILE = path.join(DOCS_DIR, "phase1-coord-log.md");
const REGISTRY_FILE = path.join(DOCS_DIR, "phase1-coord-registry.md");
const TASKS_FILE = path.join(DOCS_DIR, "coord-tasks.md");
const HANDOFF_FILE = path.join(DOCS_DIR, "handoff-coordinateurs.md");
const RESPONDER_LOG = path.join(DOCS_DIR, "coord-responder.log");
const RESPONDER_ERR = path.join(DOCS_DIR, "coord-responder.err.log");
const STATE_FILE = path.join(DOCS_DIR, "coord-responder.state.json");

/* ------------------------------------------------------------------ */
/* Configuration                                                       */
/* ------------------------------------------------------------------ */

function entierEnv(nom: string, defaut: number): number {
  const brut = process.env[nom];
  if (!brut) return defaut;
  const v = Number.parseInt(brut, 10);
  if (!Number.isFinite(v) || v <= 0) return defaut;
  return v;
}

const INTERVAL_MS = entierEnv("RESPONDER_INTERVAL_MS", 60_000);
const LOG_TAIL = entierEnv("RESPONDER_LOG_TAIL", 100);
const HEARTBEAT_MISSING_MS = entierEnv("HEARTBEAT_MISSING_MS", 120_000);
const LOCK_EXPIRED_MS = entierEnv("LOCK_EXPIRED_MS", 30 * 60 * 1000);
const TASK_TIMEOUT_MS = entierEnv("TASK_TIMEOUT_MS", 2 * 60 * 60 * 1000);

/* ------------------------------------------------------------------ */
/* Journal structuré                                                    */
/* ------------------------------------------------------------------ */

type Niveau = "info" | "warn" | "erreur" | "alerte";

function log(niveau: Niveau, message: string, donnees: Record<string, unknown> = {}): void {
  const entree = { ts: new Date().toISOString(), niveau, message, ...donnees };
  const ligne = JSON.stringify(entree);
  console.log(ligne);
  try {
    fs.mkdirSync(DOCS_DIR, { recursive: true });
    fs.appendFileSync(RESPONDER_LOG, ligne + "\n", "utf-8");
    if (niveau === "erreur" || niveau === "alerte" || niveau === "warn") {
      fs.appendFileSync(RESPONDER_ERR, ligne + "\n", "utf-8");
    }
  } catch {
    // dégradation silencieuse
  }
}

/* ------------------------------------------------------------------ */
/* État persistant (dédoublonnage)                                     */
/* ------------------------------------------------------------------ */

interface EtatResponder {
  processed: string[];
}

function lireEtat(): EtatResponder {
  try {
    const brut = JSON.parse(fs.readFileSync(STATE_FILE, "utf-8")) as Partial<EtatResponder>;
    if (Array.isArray(brut.processed)) return { processed: brut.processed };
  } catch {
    // absent ou illisible
  }
  return { processed: [] };
}

function ecrireEtat(etat: EtatResponder): void {
  try {
    // borné pour éviter une croissance infinie
    if (etat.processed.length > 5000) etat.processed = etat.processed.slice(-5000);
    fs.writeFileSync(STATE_FILE, JSON.stringify(etat, null, 2), "utf-8");
  } catch {
    // dégradation silencieuse
  }
}

const etat = lireEtat();
const processed = new Set<string>(etat.processed);

function estTraite(cle: string): boolean {
  return processed.has(cle);
}

function marquerTraite(cle: string): void {
  processed.add(cle);
  etat.processed = [...processed];
  ecrireEtat(etat);
}

/* ------------------------------------------------------------------ */
/* Lectures utilitaires                                                */
/* ------------------------------------------------------------------ */

function lireFichier(chemin: string): string {
  try {
    return fs.readFileSync(chemin, "utf-8");
  } catch {
    return "";
  }
}

function lireTail(chemin: string, n: number): string[] {
  const contenu = lireFichier(chemin);
  if (!contenu) return [];
  const lignes = contenu.split(/\r?\n/);
  return lignes.slice(-n);
}

function nowIso(): string {
  return new Date().toISOString();
}

function parseTs(valeur: string): number | null {
  if (!valeur) return null;
  const m = valeur.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/);
  if (!m) return null;
  const ts = Date.parse(m[0]);
  return Number.isNaN(ts) ? null : ts;
}

function trouverTsLigne(parts: string[]): number | null {
  for (const p of parts) {
    const ts = parseTs(p);
    if (ts !== null) return ts;
  }
  return null;
}

function normaliserParts(ligne: string): string[] {
  const raw = ligne.split("|").map((s) => s.trim());
  const first = raw.findIndex((p) => p.length > 0);
  if (first < 0) return [];
  return raw.slice(first);
}

function idSansFleche(valeur: string): string {
  return valeur.replace(/→.*/, "").replace(/->.*/, "").trim();
}

/* ------------------------------------------------------------------ */
/* Templates Q-ROUTINE                                                  */
/* ------------------------------------------------------------------ */

function slotsCible(): number {
  try {
    const out = execSync("wmic OS get FreePhysicalMemory /Value", { encoding: "utf-8", timeout: 10_000 });
    const match = out.match(/FreePhysicalMemory=(\d+)/);
    if (match) {
      const ramMB = Math.round(parseInt(match[1], 10) / 1024);
      if (ramMB > 2500) return 10;
      if (ramMB >= 1300) return 6;
      return 1;
    }
  } catch {
    // wmic absent
  }
  return 1;
}

function templateRoutine(qid: string): string {
  const slots = slotsCible();
  switch (qid) {
    case "Q-ROUTINE-01":
      return "GO standard: exécuter tâche assignée, QA 4/4 (lint→test→tsc→build), rapport à la fin";
    case "Q-ROUTINE-02":
      return "Lock détecté sur <fichier>. Attendre libération par owner ou demander override COORD1";
    case "Q-ROUTINE-03":
      return `RAM insuffisante. Réduire parallélisme à ${slots} agents (wmic check)`;
    case "Q-ROUTINE-04":
      return "Dépendance non prête. Attendre GO parent (chaîne séquentielle)";
    default:
      return `Réponse template ${qid}`;
  }
}

/* ------------------------------------------------------------------ */
/* Chaîne de tâches                                                    */
/* ------------------------------------------------------------------ */

function lireTaches(): Map<string, string> {
  const statuts = new Map<string, string>();
  const contenu = lireFichier(TASKS_FILE);
  if (!contenu) return statuts;
  for (const ligne of contenu.split(/\r?\n/)) {
    if (!ligne.startsWith("|")) continue;
    const cells = ligne.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length < 3) continue;
    const id = cells[0];
    if (/^T-\d+/i.test(id)) statuts.set(id.toUpperCase(), cells[2].toUpperCase());
  }
  return statuts;
}

function tacheSuivante(taskId: string): string | null {
  const m = taskId.match(/^T-(\d+)$/i);
  if (!m) return null;
  const num = parseInt(m[1], 10);
  const candidat = `T-${String(num + 1).padStart(3, "0")}`;
  const taches = lireTaches();
  // chaîne connue : la tâche suivante doit exister dans coord-tasks.md
  if (taches.has(candidat)) return candidat;
  return null;
}

/* ------------------------------------------------------------------ */
/* Écritures bus                                                       */
/* ------------------------------------------------------------------ */

async function appendLog(ligne: string): Promise<void> {
  await withLock(async () => {
    fs.appendFileSync(LOG_FILE, ligne.endsWith("\n") ? ligne : ligne + "\n", "utf-8");
  });
}

async function appendHandoff(contenu: string): Promise<void> {
  await withLock(async () => {
    fs.appendFileSync(HANDOFF_FILE, contenu.endsWith("\n") ? contenu : contenu + "\n", "utf-8");
  });
}

async function majRegistryStatut(id: string, nouveauStatut: string): Promise<boolean> {
  let modifie = false;
  await withLock(async () => {
    const contenu = lireFichier(REGISTRY_FILE);
    if (!contenu) return;
    const lignes = contenu.split(/\r?\n/);
    const existe = lignes.some((ligne) => {
      if (!ligne.startsWith("|")) return false;
      const cells = ligne.split("|").map((c) => c.trim());
      return cells[1] === id;
    });
    if (!existe) return;
    modifie = true;
    // reconstruction sûre : on ne réécrit que si modifié
    if (modifie) {
      // la transformation ci-dessus peut avoir altéré le format ; on refait proprement
      const lignes2 = contenu.split(/\r?\n/);
      const sortie2 = lignes2.map((ligne) => {
        if (!ligne.startsWith("|")) return ligne;
        const parts = ligne.split("|");
        // parts[0] vide
        if (parts.length < 4) return ligne;
        const idCell = parts[1].trim();
        if (idCell !== id) return ligne;
        // reconstruire avec cellules trimées
        const cells = parts.map((c) => c.trim());
        // retirer cellules vides extrêmes
        if (cells[0] === "") cells.shift();
        if (cells.length > 0 && cells[cells.length - 1] === "") cells.pop();
        while (cells.length < 7) cells.push("–");
        if (cells.length > 7) {
          const surplus = cells.length - 7;
          const mission = cells.slice(3, 4 + surplus).join(" ; ");
          const reste = cells.slice(4 + surplus);
          cells.splice(0, cells.length, cells[0], cells[1], cells[2], mission, ...reste);
          while (cells.length < 7) cells.push("–");
        }
        cells[2] = nouveauStatut;
        if (cells.length >= 7) cells[6] = nowIso();
        return `| ${cells.join(" | ")} |`;
      });
      fs.writeFileSync(REGISTRY_FILE, sortie2.join("\n"), "utf-8");
    }
  });
  return modifie;
}

/* ------------------------------------------------------------------ */
/* Alertes (exceptions)                                                */
/* ------------------------------------------------------------------ */

function alerter(motif: string, details: Record<string, unknown> = {}): void {
  log("alerte", `ALERTE COORD1 — ${motif}`, details);
}

/* ------------------------------------------------------------------ */
/* Cycle principal                                                     */
/* ------------------------------------------------------------------ */

let enCours = false;

async function cycle(): Promise<void> {
  if (enCours) {
    log("warn", "cycle précédent encore en cours — ignoré");
    return;
  }
  enCours = true;
  const debut = Date.now();
  try {
    const logLines = lireTail(LOG_FILE, LOG_TAIL);
    const now = Date.now();

    // ---- Exceptions globales ----
    // Parallélisme > 2× slots_cible
    const slots = slotsCible();
    // compter slots actifs (lignes registry avec "actif")
    const registryContenu = lireFichier(REGISTRY_FILE);
    const slotsActifs = registryContenu.split(/\r?\n/).filter((l) => l.startsWith("|") && /actif/i.test(l)).length;
    if (slotsActifs > 2 * slots) {
      const cle = `PARALLELISM_EXCEEDED|${new Date().toISOString().slice(0, 16)}`;
      if (!estTraite(cle)) {
        alerter("PARALLELISM_EXCEEDED", { slotsActifs, slotsCible: slots });
        marquerTraite(cle);
      }
    }

    // Enfant CRASH : registry EN_COURS + pas de heartbeat > 30 min
    // (détection simplifiée : lignes registry contenant EN_COURS)
    const heartbeatsIds = new Set<string>();
    try {
      const files = fs.readdirSync(DOCS_DIR).filter((f) => /^heartbeat-.+\.md$/.test(f) || /^phase1-heartbeat-.+\.md$/.test(f));
      for (const f of files) {
        const c = lireFichier(path.join(DOCS_DIR, f));
        const ts = parseTs(c);
        if (ts !== null && now - ts <= 30 * 60 * 1000) {
          // extraire id
          const idm = f.match(/(coord-[\w-]+)/);
          if (idm) heartbeatsIds.add(idm[1]);
        }
      }
    } catch {
      // silencieux
    }
    for (const ligne of registryContenu.split(/\r?\n/)) {
      if (!ligne.startsWith("|")) continue;
      const cells = ligne.split("|").map((c) => c.trim()).filter((c, i) => !(i === 0 && c === ""));
      // cells[0]=ID, cells[2]=Statut
      if (cells.length < 3) continue;
      const id = cells[0];
      if (!/^coord-/.test(id)) continue;
      const statut = cells[2] ?? "";
      if (/EN_COURS/i.test(statut) && !heartbeatsIds.has(id)) {
        // n'alerter qu'une fois par heure
        const cleH = `CRASH|${id}|${new Date().toISOString().slice(0, 13)}`;
        if (!estTraite(cleH)) {
          alerter("CRASH enfant", { id, statut });
          marquerTraite(cleH);
        }
      }
    }

    // ---- Traitement des lignes de log ----
    for (const raw of logLines) {
      if (!raw.trim()) continue;
      const parts = normaliserParts(raw);
      if (parts.length === 0) continue;
      const type = parts[0].toUpperCase();
      const cleLigne = raw.trim();

      // Exceptions par ligne
      if (raw.includes("ESCALADE_P1")) {
        if (!estTraite(cleLigne)) {
          alerter("ESCALADE_P1", { ligne: raw.trim().slice(0, 200) });
          marquerTraite(cleLigne);
        }
        continue;
      }
      if (type === "QUESTION" && (raw.includes("Q-PARENT-") || parts.some((p) => /^Q-PARENT-/i.test(p)))) {
        if (!estTraite(cleLigne)) {
          alerter("QUESTION Q-PARENT", { ligne: raw.trim().slice(0, 200) });
          marquerTraite(cleLigne);
        }
        continue;
      }
      if (type === "REPORT" && raw.includes("QA_FAIL")) {
        if (!estTraite(cleLigne)) {
          alerter("REPORT QA_FAIL", { ligne: raw.trim().slice(0, 200) });
          marquerTraite(cleLigne);
        }
        continue;
      }
      if (raw.includes("LOCK_CONFLICT")) {
        const ts = trouverTsLigne(parts);
        if (ts !== null && now - ts > 30 * 60 * 1000) {
          if (!estTraite(cleLigne)) {
            alerter("LOCK_CONFLICT > 30 min", { ligne: raw.trim().slice(0, 200) });
            marquerTraite(cleLigne);
          }
          continue;
        }
      }

      // Pattern inconnu : type non reconnu
      const typesConnus = new Set([
        "CONNECT", "REPORT", "QUESTION", "HEARTBEAT_MISSING", "LOCK_EXPIRED", "TASK",
        "ACK", "ACK COORD1", "GO", "GO COORD1", "WAIT", "STATUS", "AUDIT", "RSI",
        "RELEASE", "PRISE", "COLLISION", "CONFLIT", "RESTAURATION", "HEARTBEAT",
        "AUTOMATION", "FIX", "UPDATE", "DONE", "AUTOMATION COORD1",
      ]);
      if (!typesConnus.has(type) && /^[A-Z][A-Z0-9 _-]*$/.test(type) && type.length > 2) {
        if (!estTraite(cleLigne)) {
          alerter("Pattern inconnu", { type, ligne: raw.trim().slice(0, 200) });
          marquerTraite(cleLigne);
        }
        continue;
      }

      if (estTraite(cleLigne)) continue;

      // ---- Auto-réponses ----

      // 1. CONNECT … BOOTSTRAP
      if (type === "CONNECT" && /BOOTSTRAP/i.test(raw)) {
        const id = idSansFleche(parts[2] ?? "");
        if (id) {
          const ts = nowIso();
          await appendLog(`| ACK COORD1 | ${ts} | COORD1 | ${id} | AUTO_CONNECT_OK | Bienvenue ${id} |`);
          log("info", "ACK connexion auto", { id });
          marquerTraite(cleLigne);
        }
        continue;
      }

      // 2. REPORT … TASK_COMPLETE
      if (type === "REPORT" && raw.includes("TASK_COMPLETE")) {
        const id = idSansFleche(parts[2] ?? "");
        // extraire la tâche : dernier token ou token après TASK_COMPLETE
        let task = "";
        const idxTc = parts.findIndex((p) => /TASK_COMPLETE/i.test(p));
        if (idxTc >= 0 && parts[idxTc + 1]) task = parts[idxTc + 1];
        if (!task) task = parts[parts.length - 1] ?? "";
        const next = tacheSuivante(task.toUpperCase());
        if (id && next) {
          const ts = nowIso();
          await appendLog(`| GO COORD1 | ${ts} | COORD1 | ${next} | GO tâche suivante pour ${id} (suite de ${task}) | GO |`);
          await appendHandoff(
            `\n## GO auto-répondeur — ${ts}\n\n` +
              `- De : COORD1 (auto)\n` +
              `- Vers : ${id}\n` +
              `- Tâche : ${next}\n` +
              `- Suite de : ${task}\n` +
              `- Statut : GO\n`,
          );
          log("info", "GO tâche suivante auto", { id, task, next });
        } else {
          log("warn", "chaîne inconnue pour REPORT", { id, task });
        }
        marquerTraite(cleLigne);
        continue;
      }

      // 3. QUESTION … Q-ROUTINE-XX
      if (type === "QUESTION") {
        const id = idSansFleche(parts[2] ?? "");
        const qid = parts.find((p) => /^Q-ROUTINE-\d+$/i.test(p))?.toUpperCase() ?? "";
        if (id && qid) {
          const ts = nowIso();
          const reponse = templateRoutine(qid);
          await appendLog(`| ACK COORD1 | ${ts} | COORD1 | ${id} | ${qid} | ${reponse} |`);
          log("info", "réponse template auto", { id, qid });
          marquerTraite(cleLigne);
        }
        continue;
      }

      // 4. HEARTBEAT_MISSING|<ID> explicite dans le log
      if (type === "HEARTBEAT_MISSING") {
        const id = idSansFleche(parts[1] ?? parts[2] ?? "");
        if (id) {
          const ok = await majRegistryStatut(id, "VEILLE");
          log("info", "marquage VEILLE", { id, maj: ok });
          marquerTraite(cleLigne);
        }
        continue;
      }

      // 5. LOCK_EXPIRED|<slug>
      if (type === "LOCK_EXPIRED") {
        const slug = parts[1] ?? parts[2] ?? "";
        if (slug) {
          log("info", "purge lock expiré", { slug });
          try {
            const out = execSync("npx.cmd tsx scripts/clean-locks.ts --appliquer", {
              cwd: ROOT,
              encoding: "utf-8",
              timeout: 120_000,
            });
            log("info", "clean-locks exécuté", { sortie: String(out).trim().slice(-300) });
          } catch (e) {
            log("erreur", "échec clean-locks", { erreur: String(e).slice(0, 300) });
          }
          marquerTraite(cleLigne);
        }
        continue;
      }

      // 6. TASK|COORD1→<ID> surveillance timeout
      if (type === "TASK" && /COORD1\s*→/.test(raw)) {
        const id = idSansFleche(parts[2] ?? "");
        const ts = trouverTsLigne(parts);
        if (id && ts !== null && now - ts > TASK_TIMEOUT_MS) {
          // vérifier s'il y a un REPORT pour cet id après ts
          const aUnReport = logLines.some((l) => {
            const p = normaliserParts(l);
            return p[0]?.toUpperCase() === "REPORT" && idSansFleche(p[2] ?? "") === id && (trouverTsLigne(p) ?? 0) >= ts;
          });
          if (!aUnReport) {
            log("alerte", "TASK timeout > 2h sans REPORT", { id, ageMin: Math.round((now - ts) / 60000) });
          }
        }
        marquerTraite(cleLigne);
        continue;
      }
    }

    // ---- HEARTBEAT_MISSING implicite (registry > 120 s) ----
    const regLines = registryContenu.split(/\r?\n/);
    for (const ligne of regLines) {
      if (!ligne.startsWith("|")) continue;
      const cells = ligne.split("|").map((c) => c.trim()).filter((c, i) => !(i === 0 && c === ""));
      if (cells.length < 3) continue;
      const id = cells[0];
      if (!/^coord-/.test(id)) continue;
      // dernier update = dernière colonne si >=7, sinon horodatage col2
      const dernierUpdate = cells.length >= 7 ? cells[cells.length - 1] : cells[1];
      const ts = parseTs(dernierUpdate) ?? parseTs(cells[1]);
      if (ts !== null && now - ts > HEARTBEAT_MISSING_MS) {
        const statut = cells[2] ?? "";
        if (!/VEILLE/i.test(statut)) {
          const ok = await majRegistryStatut(id, "VEILLE");
          if (ok) log("info", "heartbeat manquant → VEILLE", { id, ageMin: Math.round((now - ts) / 60000) });
        }
      }
    }

    // ---- LOCK_EXPIRED implicite (lock > 30 min sans owner actif) ----
    try {
      const lockFiles = fs.readdirSync(DOCS_DIR).filter((f) => /^lock-.*\.md$/.test(f));
      let expired = false;
      for (const f of lockFiles) {
        const contenu = lireFichier(path.join(DOCS_DIR, f));
        const statutMatch = contenu.match(/^\s*[-*]\s*\*{0,2}statut\*{0,2}\s*[:=]\s*(.+)$/im);
        const statut = statutMatch ? statutMatch[1].trim() : "";
        if (!/lock/i.test(statut)) continue;
        const debutMatch = contenu.match(/^\s*[-*]\s*\*{0,2}(?:début|debut|start|horodatage)\*{0,2}\s*[:=]\s*(.+)$/im);
        const debutTs = debutMatch ? parseTs(debutMatch[1]) : null;
        const age = debutTs !== null ? now - debutTs : fs.statSync(path.join(DOCS_DIR, f)).mtimeMs ? now - fs.statSync(path.join(DOCS_DIR, f)).mtimeMs : 0;
        if (age > LOCK_EXPIRED_MS) {
          expired = true;
          break;
        }
      }
      if (expired) {
        const cle = `LOCK_EXPIRED_IMPLICIT|${new Date().toISOString().slice(0, 16)}`;
        if (!estTraite(cle)) {
          log("info", "purge locks expirés implicite");
          try {
            const out = execSync("npx.cmd tsx scripts/clean-locks.ts --appliquer", {
              cwd: ROOT,
              encoding: "utf-8",
              timeout: 120_000,
            });
            log("info", "clean-locks exécuté", { sortie: String(out).trim().slice(-300) });
          } catch (e) {
            log("erreur", "échec clean-locks", { erreur: String(e).slice(0, 300) });
          }
          marquerTraite(cle);
        }
      }
    } catch {
      // silencieux
    }

    log("info", "cycle terminé", { dureeMs: Date.now() - debut });
  } catch (e) {
    log("erreur", "cycle en échec", { erreur: String(e), dureeMs: Date.now() - debut });
  } finally {
    enCours = false;
  }
}

/* ------------------------------------------------------------------ */
/* Point d'entrée                                                      */
/* ------------------------------------------------------------------ */

function demarrer(): void {
  log("info", "responder daemon démarré", { intervalleMs: INTERVAL_MS, pid: process.pid });
  void cycle();
  const minuteur = setInterval(() => {
    void cycle();
  }, INTERVAL_MS);
  const arreter = (signal: string) => {
    log("info", "arrêt demandé", { signal });
    clearInterval(minuteur);
    process.exit(0);
  };
  process.on("SIGINT", () => arreter("SIGINT"));
  process.on("SIGTERM", () => arreter("SIGTERM"));
}

const cheminModule = fileURLToPath(import.meta.url);
const cheminLance = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (cheminLance && cheminLance === cheminModule) {
  if (process.argv.includes("--once")) {
    void cycle().then(() => process.exit(0));
  } else {
    demarrer();
  }
}
