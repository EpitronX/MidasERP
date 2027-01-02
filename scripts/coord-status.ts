// coord-status.ts — Statut coordination
// Projet : MidasERP

// Forcer l'encodage UTF-8 sur stdout/stderr (prévention mojibake capture console Windows cp1252)
process.stdout.setEncoding('utf8');
process.stderr.setEncoding('utf8');

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

export interface CoordStatus {
  project: string;
  coordinator_model: string;
  max_parallel_agents: number;
  rsi_enabled: boolean;
  circuit_breaker_enabled: boolean;
  saga_enabled: boolean;
  timestamp: string;
  metrics: {
    locks: {
      total: number;
      actifs: number;
      orphelins: number;
      par_statut: Record<string, number>;
    };
    tasks: {
      total: number;
      a_faire: number;
      en_cours: number;
      bloque: number;
      fait: number;
      annule: number;
    };
    heartbeats: {
      total: number;
      actifs: number;
      libres: number;
      termines: number;
      stale: number;
    };
  };
}

function toUTCISO(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function readFileUtf8(filePath: string): string {
  return readFileSync(filePath, { encoding: "utf8" });
}

function scanLocks(docsDir: string): {
  total: number;
  actifs: number;
  orphelins: number;
  par_statut: Record<string, number>;
} {
  const lockFiles: string[] = [];
  try {
    const entries = readdirSync(docsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (
        entry.isFile() &&
        entry.name.startsWith("lock-") &&
        entry.name.endsWith(".md")
      ) {
        lockFiles.push(join(docsDir, entry.name));
      }
    }
  } catch {
    // docs directory may not exist
  }

  const par_statut: Record<string, number> = {
    actif: 0,
    termine: 0,
    libere: 0,
    orphelin: 0,
  };
  let actifs = 0;
  let orphelins = 0;

  for (const file of lockFiles) {
    try {
      const content = readFileUtf8(file);
      // Parse lock status from content
      const statutMatch =
        content.match(/statut\s*[:-]\s*(\w+)/i) ||
        content.match(/status\s*[:-]\s*(\w+)/i);
      const statut = (statutMatch?.[1]?.toLowerCase() || "inconnu").trim();

      if (
        statut === "actif" ||
        statut === "active" ||
        statut === "locked" ||
        statut === "en_cours"
      ) {
        actifs++;
        par_statut.actif = (par_statut.actif || 0) + 1;
      } else if (
        statut === "termine" ||
        statut === "terminé" ||
        statut === "done" ||
        statut === "complete"
      ) {
        par_statut.termine = (par_statut.termine || 0) + 1;
      } else if (
        statut === "libere" ||
        statut === "libéré" ||
        statut === "released" ||
        statut === "free"
      ) {
        par_statut.libere = (par_statut.libere || 0) + 1;
      } else {
        orphelins++;
        par_statut.orphelin = (par_statut.orphelin || 0) + 1;
      }
    } catch {
      orphelins++;
      par_statut.orphelin = (par_statut.orphelin || 0) + 1;
    }
  }

  return { total: lockFiles.length, actifs, orphelins, par_statut };
}

function scanTasks(tasksFile: string): {
  total: number;
  a_faire: number;
  en_cours: number;
  bloque: number;
  fait: number;
  annule: number;
} {
  const counts = {
    total: 0,
    a_faire: 0,
    en_cours: 0,
    bloque: 0,
    fait: 0,
    annule: 0,
  };

  if (!existsSync(tasksFile)) {
    return counts;
  }

  try {
    const content = readFileUtf8(tasksFile);
    // Parse the markdown table for tasks
    const lines = content.split("\n");
    let inTable = false;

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
          counts.total++;
          switch (statut) {
            case "A_FAIRE":
              counts.a_faire++;
              break;
            case "EN_COURS":
              counts.en_cours++;
              break;
            case "BLOQUE":
              counts.bloque++;
              break;
            case "FAIT":
              counts.fait++;
              break;
            case "ANNULE":
              counts.annule++;
              break;
            default:
              break;
          }
        }
      } else if (inTable && !line.trim().startsWith("|")) {
        break;
      }
    }
  } catch {
    // Ignore parse errors
  }

  return counts;
}

function scanHeartbeats(docsDir: string): {
  total: number;
  actifs: number;
  libres: number;
  termines: number;
  stale: number;
} {
  const hbFiles: string[] = [];
  try {
    const entries = readdirSync(docsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (
        entry.isFile() &&
        entry.name.includes("heartbeat") &&
        entry.name.endsWith(".md")
      ) {
        hbFiles.push(join(docsDir, entry.name));
      }
    }
  } catch {
    // docs directory may not exist
  }

  const now = Date.now();
  const STALE_THRESHOLD_MS = 15 * 60 * 1000; // 15 minutes

  let actifs = 0;
  let libres = 0;
  let termines = 0;
  let stale = 0;

  for (const file of hbFiles) {
    try {
      const content = readFileUtf8(file);

      // Extract last update timestamp
      const updateMatch = content.match(
        /(?:dernier update|dernière mise à jour|last update)\s*[:-]\s*([^\n]+)/i,
      );
      let lastUpdate: Date | null = null;
      if (updateMatch) {
        const ts = updateMatch[1].trim();
        const parsed = new Date(ts);
        if (!isNaN(parsed.getTime())) {
          lastUpdate = parsed;
        }
      }

      // Extract status
      const statutMatch = content.match(/statut\s*[:-]\s*([^\n]+)/i);
      const statut = statutMatch?.[1]?.trim().toLowerCase() || "";

      if (
        statut.includes("actif") ||
        statut.includes("active") ||
        statut.includes("veille")
      ) {
        actifs++;
        if (lastUpdate && now - lastUpdate.getTime() > STALE_THRESHOLD_MS) {
          stale++;
        }
      } else if (statut.includes("libre") || statut.includes("free")) {
        libres++;
      } else if (
        statut.includes("termin") ||
        statut.includes("done") ||
        statut.includes("clôture") ||
        statut.includes("termine")
      ) {
        termines++;
      } else {
        // Default to actif if unclear
        actifs++;
        if (lastUpdate && now - lastUpdate.getTime() > STALE_THRESHOLD_MS) {
          stale++;
        }
      }
    } catch {
      // Ignore parse errors
    }
  }

  return { total: hbFiles.length, actifs, libres, termines, stale };
}

export function status(): CoordStatus {
  const docsDir = resolve("docs");
  const tasksFile = resolve("docs", "coord-tasks.md");

  const locks = scanLocks(docsDir);
  const tasks = scanTasks(tasksFile);
  const heartbeats = scanHeartbeats(docsDir);

  return {
    project: "MidasERP",
    coordinator_model: "nvidia/nvidia/nemotron-3-ultra-550b-a55b",
    max_parallel_agents: 10,
    rsi_enabled: true,
    circuit_breaker_enabled: true,
    saga_enabled: true,
    timestamp: toUTCISO(new Date()),
    metrics: {
      locks,
      tasks,
      heartbeats,
    },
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
  console.log(JSON.stringify(status(), null, 2));
}
