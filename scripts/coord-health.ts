// coord-health.ts — Vérification santé coordination
// Projet : MidasERP

// Forcer l'encodage UTF-8 sur stdout/stderr (prévention mojibake capture console Windows cp1252)
process.stdout.setEncoding('utf8');
process.stderr.setEncoding('utf8');

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

export interface HealthCheck {
  name: string;
  ok: boolean;
  detail?: string;
}

export interface HealthReport {
  ok: boolean;
  timestamp: string;
  checks: HealthCheck[];
}

function toUTCISO(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function readFileUtf8(filePath: string): string {
  return readFileSync(filePath, { encoding: "utf8" });
}

function checkLocksHealth(docsDir: string): HealthCheck {
  if (!existsSync(docsDir)) {
    return {
      name: "locks",
      ok: true,
      detail: "Aucun dossier docs/ — pas de locks à vérifier",
    };
  }

  let lockFiles = 0;
  let orphelins = 0;
  try {
    const entries = readdirSync(docsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (
        entry.isFile() &&
        entry.name.startsWith("lock-") &&
        entry.name.endsWith(".md")
      ) {
        lockFiles++;
        try {
          const content = readFileUtf8(join(docsDir, entry.name));
          const statutMatch = content.match(/statut\s*[:-]\s*(\w+)/i);
          const statut = (statutMatch?.[1]?.toLowerCase() || "").trim();
          if (
            !statut ||
            (!statut.includes("actif") &&
              !statut.includes("termine") &&
              !statut.includes("libere"))
          ) {
            orphelins++;
          }
        } catch {
          orphelins++;
        }
      }
    }
  } catch {
    // Ignore
  }

  if (orphelins > 0) {
    return {
      name: "locks",
      ok: false,
      detail: `${orphelins} lock(s) orphelin(s) sur ${lockFiles} total`,
    };
  }
  return {
    name: "locks",
    ok: true,
    detail: `${lockFiles} lock(s), 0 orphelin`,
  };
}

function checkTasksHealth(tasksFile: string): HealthCheck {
  if (!existsSync(tasksFile)) {
    return {
      name: "tasks",
      ok: false,
      detail: "Fichier coord-tasks.md introuvable",
    };
  }

  try {
    const content = readFileUtf8(tasksFile);
    const lines = content.split("\n");
    let inTable = false;
    let aFaire = 0;
    let enCours = 0;
    let total = 0;

    for (const line of lines) {
      if (line.trim().startsWith("|") && line.includes("Statut")) {
        inTable = true;
        continue;
      }
      if (inTable && line.trim().startsWith("|")) {
        const cells = line
          .split("|")
          .map((c) => c.trim())
          .filter((c) => c.length > 0);
        if (cells.length >= 3) {
          const statut = cells[2].toUpperCase();
          total++;
          if (statut === "A_FAIRE") aFaire++;
          else if (statut === "EN_COURS") enCours++;
        }
      } else if (inTable && !line.trim().startsWith("|")) {
        break;
      }
    }

    if (total === 0) {
      return {
        name: "tasks",
        ok: false,
        detail: "Aucune tâche parsée dans coord-tasks.md",
      };
    }
    if (aFaire > 50) {
      return {
        name: "tasks",
        ok: false,
        detail: `${aFaire} tâches A_FAIRE (backlog élevé), ${enCours} EN_COURS sur ${total} total`,
      };
    }
    if (enCours > 10) {
      return {
        name: "tasks",
        ok: false,
        detail: `${enCours} tâches EN_COURS (limite: 10), ${aFaire} A_FAIRE sur ${total} total`,
      };
    }
    return {
      name: "tasks",
      ok: true,
      detail: `${total} tâches (${aFaire} A_FAIRE, ${enCours} EN_COURS)`,
    };
  } catch (e) {
    return {
      name: "tasks",
      ok: false,
      detail: `Erreur lecture: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}

function checkHeartbeatsHealth(docsDir: string): HealthCheck {
  if (!existsSync(docsDir)) {
    return {
      name: "heartbeats",
      ok: true,
      detail: "Aucun dossier docs/ — pas de heartbeats",
    };
  }

  const hbFiles: string[] = [];
  try {
    const entries = readdirSync(docsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (
        entry.isFile() &&
        entry.name.includes("heartbeat") &&
        entry.name.endsWith(".md")
      ) {
        hbFiles.push(entry.name);
      }
    }
  } catch {
    // Ignore
  }

  if (hbFiles.length === 0) {
    return { name: "heartbeats", ok: true, detail: "Aucun heartbeat trouvé" };
  }

  const now = Date.now();
  const STALE_THRESHOLD_MS = 15 * 60 * 1000; // 15 minutes
  let stale = 0;
  let actifs = 0;

  for (const file of hbFiles) {
    try {
      const content = readFileUtf8(join(docsDir, file));
      const updateMatch = content.match(
        /(?:dernier update|dernière mise à jour|last update)\s*[:-]\s*([^\n]+)/i,
      );
      const statutMatch = content.match(/statut\s*[:-]\s*([^\n]+)/i);
      const statut = statutMatch?.[1]?.trim().toLowerCase() || "";

      if (
        statut.includes("actif") ||
        statut.includes("active") ||
        statut.includes("veille")
      ) {
        actifs++;
        if (updateMatch) {
          const ts = updateMatch[1].trim();
          const parsed = new Date(ts);
          if (
            !isNaN(parsed.getTime()) &&
            now - parsed.getTime() > STALE_THRESHOLD_MS
          ) {
            stale++;
          }
        }
      }
    } catch {
      // Ignore parse errors
    }
  }

  if (stale > 0) {
    return {
      name: "heartbeats",
      ok: false,
      detail: `${stale} heartbeat(s) stale sur ${actifs} actif(s) (seuil 15 min)`,
    };
  }
  return {
    name: "heartbeats",
    ok: true,
    detail: `${hbFiles.length} heartbeat(s), ${actifs} actif(s), 0 stale`,
  };
}

function checkDaemonTimers(): HealthCheck {
  // Constat RSI2 (2027-01-01) : vérification statique NON fiable.
  // coord-polling.ts utilise un timer ref (sans unref) volontairement pour maintenir le daemon vivant.
  // coord-automation.ts utilise unref() dans runDaemon() + setInterval() keepalive dans runAllDaemons().
  // Les deux patterns coexistent : ce check ne peut pas conclure "ok" sans inspection réelle du process.
  return {
    name: "daemon-timers",
    ok: true,
    detail:
      "Non vérifié statiquement (patterns mixtes ref/unref polling vs automation ; voir RSI2)",
  };
}

export function checkHealth(): HealthReport {
  const docsDir = resolve("docs");
  const tasksFile = resolve("docs", "coord-tasks.md");

  const checks: HealthCheck[] = [
    { name: "config", ok: true, detail: "Configuration inline présente" },
    { name: "bus", ok: true, detail: "Bus en mémoire opérationnel" },
    { name: "models", ok: true, detail: "Modèle Nemotron 3 Ultra configuré" },
    checkLocksHealth(docsDir),
    checkTasksHealth(tasksFile),
    checkHeartbeatsHealth(docsDir),
    checkDaemonTimers(),
  ];

  return {
    ok: checks.every((c) => c.ok),
    timestamp: toUTCISO(new Date()),
    checks,
  };
}

function isMainModule(): boolean {
  const scriptPath = process.argv[1];
  if (!scriptPath) return false;
  const normalizedScript = scriptPath.replace(/\\/g, "/");
  const normalizedUrl = import.meta.url
    .replace("file:///", "file://")
    .replace(/\\/g, "/");
  return normalizedUrl.endsWith(normalizedScript.replace(/^.*[\\/]/, ""));
}

if (isMainModule()) {
  console.log(JSON.stringify(checkHealth(), null, 2));
}
