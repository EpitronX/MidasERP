/**
 * Endpoint HTTP `/health` pour le monitoring externe de la coordination.
 *
 * Serveur HTTP minimal basé sur le module `node:http` (sans Express) exposant :
 *   - `GET /health`      → `{ status, checks[], uptime, version, timestamp }`
 *   - `GET /health/live` → liveness probe (toujours 200 si le processus est vivant)
 *   - `GET /health/ready`→ readiness probe (vérifie bus, registry, locks)
 *
 * Port configurable via `HEALTH_PORT` (défaut 3333), hôte via `HEALTH_HOST`
 * (défaut `0.0.0.0`). Logs JSON structurés sur stdout. Arrêt gracieux sur
 * `SIGTERM` / `SIGINT`.
 *
 * Intégration :
 *   import { startHealthServer } from "./health-endpoint";
 *   const server = startHealthServer(); // ou startHealthServer(8080)
 *
 * Exécution directe :
 *   npx tsx scripts/health-endpoint.ts
 */

import http from "node:http";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

/* ------------------------------------------------------------------ */
/* Chemins / configuration                                            */
/* ------------------------------------------------------------------ */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const DOCS_DIR = process.env.HEALTH_DOCS_DIR
  ? path.resolve(process.env.HEALTH_DOCS_DIR)
  : path.join(process.cwd(), "docs");

const REGISTRY_FILE = process.env.HEALTH_REGISTRY_FILE
  ? path.resolve(process.env.HEALTH_REGISTRY_FILE)
  : path.join(DOCS_DIR, "phase1-coord-registry.md");

const LOCKS_DIR = process.env.HEALTH_LOCKS_DIR
  ? path.resolve(process.env.HEALTH_LOCKS_DIR)
  : DOCS_DIR;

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

const HEARTBEAT_TTL_MS = (() => {
  const brut = process.env.HEARTBEAT_TTL_MS;
  if (!brut) return 120_000;
  const v = Number.parseInt(brut, 10);
  return Number.isFinite(v) && v > 0 ? v : 120_000;
})();

const CHECK_NAMES = {
  bus: "bus",
  registry: "registry",
  locks: "locks",
  daemons: "daemons",
  qa: "qa",
} as const;

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export type CheckStatus = "ok" | "warn" | "fail";

export interface HealthCheck {
  name: string;
  status: CheckStatus;
  ok: boolean;
  message: string;
  details?: Record<string, unknown>;
}

export interface HealthPayload {
  status: "ok" | "degraded" | "error";
  checks: HealthCheck[];
  uptime: number;
  version: string;
  timestamp: string;
}

export interface HealthServerOptions {
  port?: number;
  host?: string;
}

/* ------------------------------------------------------------------ */
/* Journal structuré (JSON)                                           */
/* ------------------------------------------------------------------ */

type Niveau = "info" | "warn" | "error";

function log(niveau: Niveau, message: string, donnees: Record<string, unknown> = {}): void {
  const entree = {
    ts: new Date().toISOString(),
    niveau,
    component: "health-endpoint",
    message,
    ...donnees,
  };
  try {
    console.log(JSON.stringify(entree));
  } catch {
    // Ne jamais faire échouer le serveur sur un log.
  }
}

/* ------------------------------------------------------------------ */
/* Utilitaires                                                        */
/* ------------------------------------------------------------------ */

function lireVersion(): string {
  try {
    const brut = fs.readFileSync(path.join(ROOT, "package.json"), "utf-8");
    const pkg = JSON.parse(brut) as { version?: unknown };
    return typeof pkg.version === "string" ? pkg.version : "0.1.0";
  } catch {
    return "0.1.0";
  }
}

function fichierLisible(chemin: string): boolean {
  try {
    fs.accessSync(chemin, fs.constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

function dossierLisible(chemin: string): boolean {
  try {
    const st = fs.statSync(chemin);
    return st.isDirectory();
  } catch {
    return false;
  }
}

function dernierMtimeMs(chemin: string): number | null {
  try {
    return fs.statSync(chemin).mtimeMs;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Checks individuels                                                 */
/* ------------------------------------------------------------------ */

/** Vérifie l'accessibilité du bus de coordination (fichiers requis). */
export function verifierBus(): HealthCheck {
  const debut = Date.now();
  const manquants: string[] = [];
  const presents: string[] = [];
  for (const f of FICHIERS_BUS) {
    const chemin = path.join(DOCS_DIR, f);
    if (fichierLisible(chemin)) presents.push(f);
    else manquants.push(f);
  }
  // Fichiers critiques : registry + log.
  const critiquesManquants = manquants.filter(
    (f) => f === "phase1-coord-registry.md" || f === "phase1-coord-log.md",
  );
  let status: CheckStatus = "ok";
  let ok = true;
  let message = `${presents.length}/${FICHIERS_BUS.length} fichiers du bus présents`;
  if (critiquesManquants.length > 0) {
    status = "fail";
    ok = false;
    message = `Fichiers critiques manquants : ${critiquesManquants.join(", ")}`;
  } else if (manquants.length > 0) {
    status = "warn";
    ok = true;
    message = `Fichiers optionnels manquants : ${manquants.join(", ")}`;
  }
  return {
    name: CHECK_NAMES.bus,
    status,
    ok,
    message,
    details: { presents: presents.length, total: FICHIERS_BUS.length, manquants, durationMs: Date.now() - debut },
  };
}

/** Vérifie l'accessibilité et la validité du registre. */
export function verifierRegistry(): HealthCheck {
  const debut = Date.now();
  if (!fichierLisible(REGISTRY_FILE)) {
    return {
      name: CHECK_NAMES.registry,
      status: "fail",
      ok: false,
      message: `Registre inaccessible : ${REGISTRY_FILE}`,
      details: { durationMs: Date.now() - debut },
    };
  }
  try {
    const contenu = fs.readFileSync(REGISTRY_FILE, "utf-8");
    const lignes = contenu.split("\n").filter((l) => l.trim().startsWith("|"));
    let lignesDonnees = 0;
    let colonnesInvalides = 0;
    for (const ligne of lignes) {
      const cells = ligne.split("|").map((s) => s.trim()).filter(Boolean);
      if (cells.length === 0) continue;
      if (cells[0].toLowerCase() === "id") continue;
      if (/^\|?[-:|\s]+\|?$/.test(ligne.trim())) continue;
      lignesDonnees++;
      if (cells.length !== 7) colonnesInvalides++;
    }
    let status: CheckStatus = "ok";
    const ok = true;
    let message = `Registre accessible (${lignesDonnees} entrée(s))`;
    if (colonnesInvalides > 0) {
      status = "warn";
      message = `Registre accessible mais ${colonnesInvalides} ligne(s) à colonnage invalide`;
    }
    return {
      name: CHECK_NAMES.registry,
      status,
      ok,
      message,
      details: { entrees: lignesDonnees, colonnesInvalides, durationMs: Date.now() - debut },
    };
  } catch (e) {
    return {
      name: CHECK_NAMES.registry,
      status: "fail",
      ok: false,
      message: `Lecture du registre échouée : ${String(e)}`,
      details: { durationMs: Date.now() - debut },
    };
  }
}

/** Vérifie la validité des locks (répertoire lisible + locks bien formés). */
export function verifierLocks(): HealthCheck {
  const debut = Date.now();
  if (!dossierLisible(LOCKS_DIR)) {
    return {
      name: CHECK_NAMES.locks,
      status: "fail",
      ok: false,
      message: `Répertoire des locks inaccessible : ${LOCKS_DIR}`,
      details: { durationMs: Date.now() - debut },
    };
  }
  let fichiers: string[] = [];
  try {
    fichiers = fs.readdirSync(LOCKS_DIR).filter((f) => f.startsWith("lock-") && f.endsWith(".md"));
  } catch (e) {
    return {
      name: CHECK_NAMES.locks,
      status: "fail",
      ok: false,
      message: `Lecture des locks échouée : ${String(e)}`,
      details: { durationMs: Date.now() - debut },
    };
  }
  let invalides = 0;
  for (const f of fichiers) {
    try {
      const contenu = fs.readFileSync(path.join(LOCKS_DIR, f), "utf-8");
      const aOwner = /owner|id/i.test(contenu);
      const aStatut = /statut/i.test(contenu);
      if (!aOwner || !aStatut) invalides++;
    } catch {
      invalides++;
    }
  }
  let status: CheckStatus = "ok";
  const ok = true;
  let message = `${fichiers.length} lock(s) présent(s), ${invalides} invalide(s)`;
  if (invalides > 0) {
    status = "warn";
  }
  // Vérifie aussi le verrou coord (.coord-lock) : orphelin si > TTL.
  const lockCoord = path.join(LOCKS_DIR, ".coord-lock");
  if (fichierLisible(lockCoord)) {
    const mtime = dernierMtimeMs(lockCoord);
    if (mtime !== null && Date.now() - mtime > 10_000) {
      status = "warn";
      message += " ; verrou coord potentiellement orphelin";
    }
  }
  return {
    name: CHECK_NAMES.locks,
    status,
    ok,
    message,
    details: { total: fichiers.length, invalides, durationMs: Date.now() - debut },
  };
}

/** Vérifie que des daemons sont vivants (heartbeats récents). */
export function verifierDaemons(): HealthCheck {
  const debut = Date.now();
  let fichiers: string[] = [];
  try {
    fichiers = fs
      .readdirSync(DOCS_DIR)
      .filter((f) => (f.startsWith("heartbeat-") || f.startsWith("phase1-heartbeat-")) && f.endsWith(".md"));
  } catch {
    fichiers = [];
  }
  if (fichiers.length === 0) {
    return {
      name: CHECK_NAMES.daemons,
      status: "warn",
      ok: true,
      message: "Aucun heartbeat de daemon trouvé",
      details: { total: 0, vivants: 0, durationMs: Date.now() - debut },
    };
  }
  const maintenant = Date.now();
  let vivants = 0;
  for (const f of fichiers) {
    const mtime = dernierMtimeMs(path.join(DOCS_DIR, f));
    if (mtime !== null && maintenant - mtime <= HEARTBEAT_TTL_MS) vivants++;
  }
  let status: CheckStatus = "ok";
  const ok = true;
  let message = `${vivants}/${fichiers.length} daemon(s) vivant(s)`;
  if (vivants === 0) {
    status = "warn";
    message = `Aucun daemon vivant (${fichiers.length} heartbeat(s) périmé(s))`;
  }
  return {
    name: CHECK_NAMES.daemons,
    status,
    ok,
    message,
    details: { total: fichiers.length, vivants, ttlMs: HEARTBEAT_TTL_MS, durationMs: Date.now() - debut },
  };
}

/** Vérifie le statut QA (env QA_STATUS ou présence de checklist-qa.md). */
export function verifierQA(): HealthCheck {
  const debut = Date.now();
  const envStatus = process.env.QA_STATUS;
  if (envStatus) {
    const ok = /^(ok|pass|success|vert)$/i.test(envStatus);
    return {
      name: CHECK_NAMES.qa,
      status: ok ? "ok" : "fail",
      ok,
      message: `QA status (env) : ${envStatus}`,
      details: { source: "env", durationMs: Date.now() - debut },
    };
  }
  const checklist = path.join(DOCS_DIR, "checklist-qa.md");
  if (fichierLisible(checklist)) {
    return {
      name: CHECK_NAMES.qa,
      status: "ok",
      ok: true,
      message: "QA : checklist-qa.md présent",
      details: { source: "fichier", durationMs: Date.now() - debut },
    };
  }
  return {
    name: CHECK_NAMES.qa,
    status: "warn",
    ok: true,
    message: "QA : statut indéterminé (aucune source)",
    details: { source: "none", durationMs: Date.now() - debut },
  };
}

/* ------------------------------------------------------------------ */
/* Agrégation                                                         */
/* ------------------------------------------------------------------ */

export type HealthScope = "all" | "ready" | "live";

/** Effectue l'ensemble des checks selon le périmètre. */
export function effectuerChecks(scope: HealthScope = "all"): HealthCheck[] {
  if (scope === "live") return [];
  if (scope === "ready") {
    return [verifierBus(), verifierRegistry(), verifierLocks()];
  }
  return [verifierBus(), verifierRegistry(), verifierLocks(), verifierDaemons(), verifierQA()];
}

/** Calcule le statut global à partir des checks. */
export function calculerStatus(checks: HealthCheck[]): "ok" | "degraded" | "error" {
  if (checks.some((c) => c.status === "fail")) return "error";
  if (checks.some((c) => c.status === "warn")) return "degraded";
  return "ok";
}

function construirePayload(scope: HealthScope): { payload: HealthPayload; httpStatus: number } {
  const checks = effectuerChecks(scope);
  const status = scope === "live" ? "ok" : calculerStatus(checks);
  const payload: HealthPayload = {
    status,
    checks,
    uptime: process.uptime(),
    version: lireVersion(),
    timestamp: new Date().toISOString(),
  };
  let httpStatus = 200;
  if (scope !== "live" && status === "error") httpStatus = 503;
  if (scope === "ready" && checks.some((c) => !c.ok)) httpStatus = 503;
  return { payload, httpStatus };
}

/* ------------------------------------------------------------------ */
/* Serveur HTTP                                                       */
/* ------------------------------------------------------------------ */

function envoyerJson(res: http.ServerResponse, status: number, body: unknown): void {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(json),
    "Cache-Control": "no-store",
  });
  res.end(json);
}

function creerServeur(): http.Server {
  const server = http.createServer((req, res) => {
    const url = (req.url || "/").split("?")[0];
    const method = req.method || "GET";

    // Liveness : toujours 200 si le processus est vivant.
    if (method === "GET" && url === "/health/live") {
      log("info", "liveness probe", { path: url });
      envoyerJson(res, 200, { status: "ok", timestamp: new Date().toISOString() });
      return;
    }

    if (method === "GET" && url === "/health/ready") {
      const { payload, httpStatus } = construirePayload("ready");
      log("info", "readiness probe", { path: url, status: payload.status, httpStatus });
      envoyerJson(res, httpStatus, payload);
      return;
    }

    if (method === "GET" && url === "/health") {
      const { payload, httpStatus } = construirePayload("all");
      log("info", "health check", { path: url, status: payload.status, httpStatus });
      envoyerJson(res, httpStatus, payload);
      return;
    }

    // 404 pour le reste.
    envoyerJson(res, 404, { error: "Not Found", path: url });
  });

  server.on("error", (err) => {
    log("error", "erreur serveur HTTP", { error: String(err) });
  });

  return server;
}

export interface StartHealthServerResult {
  server: http.Server;
  port: number;
  host: string;
}

/**
 * Démarre le serveur de health checks.
 *
 * Signature flexible :
 *   startHealthServer()                      → port/env HEALTH_PORT, host/env HEALTH_HOST
 *   startHealthServer(8080)                  → port 8080
 *   startHealthServer({ port, host })        → options
 */
export function startHealthServer(
  portOrOptions?: number | HealthServerOptions,
): http.Server {
  const opts: HealthServerOptions =
    typeof portOrOptions === "number"
      ? { port: portOrOptions }
      : portOrOptions || {};

  const portEnv = process.env.HEALTH_PORT;
  const port =
    typeof opts.port === "number"
      ? opts.port
      : portEnv
        ? Number.parseInt(portEnv, 10) || 3333
        : 3333;

  const host = opts.host || process.env.HEALTH_HOST || "0.0.0.0";

  const server = creerServeur();

  server.listen(port, host, () => {
    log("info", "serveur health démarré", { port, host, pid: process.pid });
  });

  // Expose le port/hôte pour les consommateurs (tests, monitoring).
  (server as { port?: number; host?: string }).port = port;
  (server as { port?: number; host?: string }).host = host;

  // Arrêt gracieux.
  const arreter = (signal: string) => {
    log("info", "arrêt gracieux demandé", { signal });
    server.close(() => {
      log("info", "serveur health arrêté", {});
      process.exit(0);
    });
    // Filet de sécurité : forcer après 5 s.
    setTimeout(() => {
      log("warn", "arrêt forcé après délai", {});
      process.exit(1);
    }, 5000).unref();
  };

  // Enregistrer les handlers une seule fois par process.
  if (!(process as { __healthHandlers?: boolean }).__healthHandlers) {
    (process as { __healthHandlers?: boolean }).__healthHandlers = true;
    process.on("SIGTERM", () => arreter("SIGTERM"));
    process.on("SIGINT", () => arreter("SIGINT"));
  }

  return server;
}

/* ------------------------------------------------------------------ */
/* CLI                                                                */
/* ------------------------------------------------------------------ */

const cheminModule = fileURLToPath(import.meta.url);
const cheminLance = process.argv[1] ? path.resolve(process.argv[1]) : "";

if (cheminLance && cheminLance === cheminModule) {
  const portArg = process.argv.slice(2).find((a) => a.startsWith("--port="));
  const port = portArg ? Number.parseInt(portArg.split("=")[1], 10) : undefined;
  startHealthServer(port);
  // Le processus reste vivant grâce au serveur en écoute.
}
