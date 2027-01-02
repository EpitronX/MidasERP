// coord-automation.ts — Automatisation daemons coordination
// Projet : MidasERP

// Forcer l'encodage UTF-8 sur stdout/stderr (prévention mojibake capture console Windows cp1252)
process.stdout.setEncoding('utf8');
process.stderr.setEncoding('utf8');

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { checkHealth } from "./coord-health";
import { size, poll } from "./coord-polling";
import { status } from "./coord-status";

interface DaemonConfig {
  enabled: boolean;
  intervalMs?: number;
  script?: string;
  [key: string]: unknown;
}

const daemons: Record<string, DaemonConfig> = {
  "coord-polling": {
    enabled: true,
    intervalMs: 1000,
    script: "scripts/coord-polling.ts",
  },
  "coord-status": {
    enabled: true,
    intervalMs: 300000,
    script: "scripts/coord-status.ts",
  }, // 5 min
  "coord-health": {
    enabled: true,
    intervalMs: 60000,
    script: "scripts/coord-health.ts",
  }, // 1 min
  "rsi-loop": {
    enabled: true,
    intervalMs: 3600000,
    script: "scripts/rsi-loop.ts",
  }, // 1h
};

export function listDaemons(): Array<{ name: string } & DaemonConfig> {
  return Object.entries(daemons).map(([name, d]) => ({ name, ...d }));
}

export function isEnabled(name: string): boolean {
  return !!daemons[name]?.enabled;
}

export function getDaemonConfig(name: string): DaemonConfig | undefined {
  return daemons[name];
}

/**
 * Force un horodatage ISO vers le format UTC strict (AAAA-MM-JJTHH:mm:ssZ).
 * Si la valeur n'est pas un horodatage ISO valide, la retourne inchangée.
 */
export function forcerUTC(valeur: string): string {
  const trimmed = valeur.trim();
  // Détecter un format ISO 8601 (avec ou sans fuseau, avec ou sans millisecondes)
  const isoRegex =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:?\d{2})?$/;
  if (!isoRegex.test(trimmed)) {
    return valeur;
  }
  const date = new Date(trimmed);
  if (isNaN(date.getTime())) {
    return valeur;
  }
  // Retourner en UTC strict : AAAA-MM-JJTHH:mm:ssZ
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function writeFileUtf8(filePath: string, content: string): void {
  writeFileSync(filePath, content, { encoding: "utf8" });
}

function ensureDir(dirPath: string): void {
  if (!existsSync(dirPath)) {
    mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * Écrit le rapport de statut coordination dans docs/coord-status.md
 * avec horodatage UTC strict et encodage UTF-8 explicite.
 */
export async function writeCoordStatusReport(): Promise<void> {
  const docsDir = resolve("docs");
  ensureDir(docsDir);

  const statusData = status();

  const report = `# Rapport de statut coordination — ${statusData.timestamp}

## Configuration
- Projet : ${statusData.project}
- Modèle coordinateur : ${statusData.coordinator_model}
- Max agents parallèles : ${statusData.max_parallel_agents}
- RSI activé : ${statusData.rsi_enabled ? "oui" : "non"}
- Circuit breaker : ${statusData.circuit_breaker_enabled ? "oui" : "non"}
- Saga : ${statusData.saga_enabled ? "oui" : "non"}

## Métriques temps réel (scan disque)

### Locks
- Total : ${statusData.metrics.locks.total}
- Actifs : ${statusData.metrics.locks.actifs}
- Orphelins : ${statusData.metrics.locks.orphelins}
- Par statut : ${JSON.stringify(statusData.metrics.locks.par_statut, null, 2)}

### Tâches (coord-tasks.md)
- Total : ${statusData.metrics.tasks.total}
- A_FAIRE : ${statusData.metrics.tasks.a_faire}
- EN_COURS : ${statusData.metrics.tasks.en_cours}
- BLOQUE : ${statusData.metrics.tasks.bloque}
- FAIT : ${statusData.metrics.tasks.fait}
- ANNULE : ${statusData.metrics.tasks.annule}

### Heartbeats
- Total : ${statusData.metrics.heartbeats.total}
- Actifs : ${statusData.metrics.heartbeats.actifs}
- Libres : ${statusData.metrics.heartbeats.libres}
- Terminés : ${statusData.metrics.heartbeats.termines}
- Stale (>15min) : ${statusData.metrics.heartbeats.stale}
`;

  const reportPath = join(docsDir, "coord-status.md");
  writeFileUtf8(reportPath, report);
  console.log(`Rapport écrit : ${reportPath} (UTF-8)`);
}

/**
 * Lance un daemon avec pattern récursif setTimeout + unref() pour Node v26.
 */
export async function runDaemon(
  name: string,
  fn: () => Promise<void>,
  intervalMs: number,
): Promise<void> {
  const config = daemons[name];
  if (!config?.enabled) {
    console.log(`Daemon ${name} désactivé`);
    return;
  }

  console.log(`Démarrage daemon ${name} (intervalle ${intervalMs}ms)`);

  async function tick(): Promise<void> {
    try {
      await fn();
    } catch (e) {
      console.error(
        `Erreur daemon ${name}:`,
        e instanceof Error ? e.message : String(e),
      );
    }

    // Recursive setTimeout with unref for Node v26 compatibility
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        resolve();
        tick();
      }, intervalMs);
      timer.unref();
    });
  }

  await tick();
}

/**
 * Exécute tous les daemons activés (pour tests / exécution unique)
 */
export async function runAllDaemonsOnce(): Promise<void> {
  console.log("\n=== Exécution unique: coord-status ===");
  console.log(JSON.stringify(status(), null, 2));

  console.log("\n=== Exécution unique: coord-health ===");
  console.log(JSON.stringify(checkHealth(), null, 2));

  console.log("\n=== Exécution unique: coord-polling ===");
  console.log("Poll iteration (size:", size(), ")");
}

/**
 * Lance tous les daemons en continu (mode daemon)
 */
export async function runAllDaemons(): Promise<void> {
  const daemonList = listDaemons().filter((d) => d.enabled);
  
  for (const d of daemonList) {
    if (d.name === "coord-polling" && d.script) {
      console.log(`Démarrage daemon ${d.name} (intervalle ${d.intervalMs}ms)`);
      poll(d.intervalMs!).catch((e) => {
        console.error(`Erreur daemon ${d.name}:`, e instanceof Error ? e.message : String(e));
      });
    } else if (d.script) {
      // Pour les autres daemons, on utilise runDaemon avec la fonction appropriée
      let fn: () => Promise<void>;
      switch (d.name) {
        case "coord-status":
          fn = writeCoordStatusReport;
          break;
        case "coord-health":
          fn = async () => {
            await checkHealth();
          };
          break;
        case "rsi-loop":
          fn = async () => {
            const { runRsi } = await import("./rsi-loop");
            await runRsi(false);
          };
          break;
        default:
          continue;
      }
      runDaemon(d.name, fn, d.intervalMs!).catch((e) => {
        console.error(`Erreur daemon ${d.name}:`, e instanceof Error ? e.message : String(e));
      });
    }
  }
  
  // Garder le processus en vie
  setInterval(() => {}, 1000);
}

// Auto-exécution si lancé directement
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
  const args = process.argv.slice(2);
  const command = args[0];

  switch (command) {
    case "status":
      writeCoordStatusReport().catch((e) => {
        console.error(e);
        process.exit(1);
      });
      break;
    case "daemons":
      console.log(
        "Daemons coordination:",
        listDaemons()
          .map((d) => d.name + (d.enabled ? " (on)" : " (off)"))
          .join(", "),
      );
      break;
    case "run-once":
      runAllDaemonsOnce().catch((e) => {
        console.error(e);
        process.exit(1);
      });
      break;
    case "start":
      runAllDaemons().catch((e) => {
        console.error(e);
        process.exit(1);
      });
      break;
    default:
      console.log(
        "Usage: npx tsx scripts/coord-automation.ts [status|daemons|run-once|start]",
      );
      console.log(
        "Daemons:",
        listDaemons()
          .map((d) => d.name + (d.enabled ? " (on)" : " (off)"))
          .join(", "),
      );
      break;
  }
}
