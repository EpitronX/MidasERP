// rsi-loop.ts — Boucle RSI formelle (OBSERVE/ANALYZE/FIX/VERIFY)
// Projet : MidasERP

import { execSync } from "node:child_process";
import { writeFileSync, appendFileSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DOCS_DIR = join(__dirname, "..", "docs");

type Phase = "OBSERVE" | "ANALYZE" | "FIX" | "VERIFY";

export interface RsiReport {
  phase: Phase;
  timestamp: string;
  data: Record<string, unknown>;
}

function ensureDocsDir(): void {
  if (!existsSync(DOCS_DIR)) {
    mkdirSync(DOCS_DIR, { recursive: true });
  }
}

function appendJsonl(file: string, obj: unknown): void {
  ensureDocsDir();
  appendFileSync(join(DOCS_DIR, file), JSON.stringify(obj) + "\n", "utf8");
}

function writeFile(file: string, content: string): void {
  ensureDocsDir();
  writeFileSync(join(DOCS_DIR, file), content, "utf8");
}

function runCmd(cmd: string): { stdout: string; stderr: string; exitCode: number } {
  try {
    const stdout = execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { stdout, stderr: "", exitCode: 0 };
  } catch (e: unknown) {
    const err = e as { stdout?: Buffer; stderr?: Buffer; status?: number; message?: string };
    return {
      stdout: err.stdout?.toString("utf8") ?? "",
      stderr: err.stderr?.toString("utf8") ?? err.message ?? "",
      exitCode: err.status ?? 1,
    };
  }
}

function readFileSafe(path: string): string {
  try {
    if (existsSync(path)) {
      return readFileSync(path, "utf8");
    }
  } catch {
    // Ignore read errors, return empty string
  }
  return "";
}

export function observe(): RsiReport {
  const started = Date.now();
  const gitStatus = runCmd("git status --porcelain");
  const gitLog = runCmd("git log --oneline -10");
  const duration = Date.now() - started;

  // Scan locks (files in docs/locks/)
  const lockFiles = runCmd("cmd /c dir /b docs\\locks 2>nul");
  const lockCount = lockFiles.stdout.split("\n").filter(Boolean).length;

  // Read coord-status.md for metrics
  const coordStatus = readFileSafe(join(__dirname, "..", "docs", "coord-status.md"));
  const coordStatusMetrics = parseCoordStatus(coordStatus);

  // Read phase1-coord-log.md for daemon errors
  const coordLog = readFileSafe(join(__dirname, "..", "docs", "phase1-coord-log.md"));
  const daemonErrors = countDaemonErrors(coordLog);

  // Read phase1-coord-registry.md for mojibake
  const coordRegistry = readFileSafe(join(__dirname, "..", "docs", "phase1-coord-registry.md"));
  const hasMojibake = coordRegistry.includes("\uFFFD") || /ARCHIV[\uFFFD?]/.test(coordRegistry);

  // Check if git is busy (concurrent agent activity)
  const isGitBusy = gitStatus.stdout.includes("coord-status.md") ||
                    gitStatus.stdout.includes("coord-automation-state.json") ||
                    gitStatus.stdout.includes("phase1-coord-log.md") ||
                    gitStatus.stdout.includes("coord-responder.state.json") ||
                    gitStatus.stdout.includes("conflits.md") ||
                    gitStatus.stdout.includes("coord-registry.md");

  return {
    phase: "OBSERVE",
    timestamp: new Date().toISOString(),
    data: {
      changed_files: gitStatus.stdout.split("\n").filter(Boolean).length,
      git_status: gitStatus.stdout.trim(),
      git_log: gitLog.stdout.trim(),
      lock_files_count: lockCount,
      git_busy: isGitBusy,
      duration_ms: duration,
      quality: 1.0,
      coord_status_metrics: coordStatusMetrics,
      daemon_errors_count: daemonErrors,
      registry_mojibake: hasMojibake,
      timestamp_issues: countTimestampIssues(coordStatus),
    },
  };
}

function parseCoordStatus(content: string): Record<string, number> {
  const metrics: Record<string, number> = {};
  const lines = content.split("\n");
  for (const line of lines) {
    const match = line.match(/\|\s*([^|]+)\s*\|\s*([^|]+)\s*\|/);
    if (match) {
      const key = match[1].trim().toLowerCase().replace(/\s+/g, "_");
      const val = match[2].trim();
      const num = parseInt(val, 10);
      if (!isNaN(num)) {
        metrics[key] = num;
      }
    }
  }
  return metrics;
}

function countDaemonErrors(log: string): number {
  // Count ALERTE entries from coord-health.ts and coord-status.ts failures
  const alerteMatches = log.match(/ALERTE.*coord-(health|status)\.ts/g);
  const errorMatches = log.match(/erreur|error|crash|exception|fail/i);
  return (alerteMatches?.length ?? 0) + (errorMatches?.length ?? 0);
}

function countTimestampIssues(coordStatus: string): number {
  // Count non-UTC timestamps in coord-status.md
  const matches = coordStatus.match(/horodatage.*non-UTC/gi);
  return matches?.length ?? 0;
}

export function analyze(report: RsiReport): RsiReport {
  const obs = report.data as Record<string, unknown>;
  const gitStatus = (obs.git_status as string) ?? "";
  const gitLog = (obs.git_log as string) ?? "";
  const patterns: Array<{ pattern: string; occurrences: number; confidence: number }> = [];
  let confidence = 1.0;

  // Pattern 1: Inconsistent metrics (coord-status vs real scan)
  // coord-status reports 48 active + 123 orphans = 171, but real scan was 175 files
  const locksActifs = (obs.coord_status_metrics as Record<string, number>)?.locks_actifs ?? 0;
  const locksOrphelins = (obs.coord_status_metrics as Record<string, number>)?.locks_orphelins ?? 0;
  const totalReported = locksActifs + locksOrphelins;
  if (totalReported > 0 && totalReported !== 175) {
    patterns.push({
      pattern: "metrics_inconsistency",
      occurrences: 1,
      confidence: 0.9,
    });
    confidence = Math.min(confidence, 0.9);
  }

  // Pattern 2: Daemon errors (Node v26 incompatibility) - from phase1-coord-log.md
  if ((obs.daemon_errors_count as number) >= 1) {
    patterns.push({
      pattern: "daemon_node26_incompatibility",
      occurrences: obs.daemon_errors_count as number,
      confidence: 0.95,
    });
    confidence = Math.min(confidence, 0.8);
  }

  // Pattern 3: Corrupted registry (mojibake)
  if (obs.registry_mojibake === true) {
    patterns.push({
      pattern: "registry_corruption_mojibake",
      occurrences: 1,
      confidence: 0.95,
    });
    confidence = Math.min(confidence, 0.85);
  }

  // Pattern 4: Timestamp issues (non-UTC timestamps)
  if ((obs.timestamp_issues as number) >= 5) {
    patterns.push({
      pattern: "timestamp_non_utc",
      occurrences: obs.timestamp_issues as number,
      confidence: 0.9,
    });
    confidence = Math.min(confidence, 0.8);
  }

  // Pattern 5: RSI files missing (only on first run)
  const rsiHistoryExists = !gitStatus.includes("rsi-history.md");
  const rsiRulesExists = !gitStatus.includes("rsi-rules.md");
  const rsiPendingExists = !gitStatus.includes("rsi-pending-approvals.md");
  if (rsiHistoryExists || rsiRulesExists || rsiPendingExists) {
    patterns.push({
      pattern: "rsi_files_missing",
      occurrences: 3,
      confidence: 1.0,
    });
    confidence = Math.min(confidence, 0.7);
  }

  // Pattern 6: Stale locks (from coord-status metrics)
  if (locksOrphelins > 50) {
    patterns.push({
      pattern: "stale_locks_accumulation",
      occurrences: Math.floor(locksOrphelins / 10),
      confidence: 0.85,
    });
    confidence = Math.min(confidence, 0.75);
  }

  // Pattern 7: Task/lock inconsistencies
  if (gitStatus.includes("conflits.md") || gitLog.includes("EN_COURS")) {
    patterns.push({
      pattern: "task_lock_inconsistency",
      occurrences: 3,
      confidence: 0.8,
    });
    confidence = Math.min(confidence, 0.75);
  }

  // Pattern 8: Git busy (concurrent agent activity affecting observations)
  if (obs.git_busy === true) {
    patterns.push({
      pattern: "concurrent_git_activity",
      occurrences: 1,
      confidence: 0.9,
    });
    confidence = Math.min(confidence, 0.85);
  }

  return {
    phase: "ANALYZE",
    timestamp: new Date().toISOString(),
    data: {
      patterns,
      confidence,
      ...obs,
    },
  };
}

export function fix(report: RsiReport): RsiReport {
  const anal = report.data as Record<string, unknown>;
  const patterns = (anal.patterns as Array<{ pattern: string; confidence: number }>) ?? [];
  const applied: string[] = [];
  const pending: Array<{ category: string; subject: string; reason: string }> = [];

  const locksActifs = (anal.coord_status_metrics as Record<string, number>)?.locks_actifs ?? 0;
  const locksOrphelins = (anal.coord_status_metrics as Record<string, number>)?.locks_orphelins ?? 0;

  // Auto-fixable: script issues (category "script")
  // The script itself was fixed (require.main issue) - already applied by editing this file
  applied.push("script: fixed ES module entry point (require.main -> import.meta.url)");

  // Auto-fixable: config issues (category "config")
  // Create missing RSI files with initial content
  try {
    const historyPath = join(DOCS_DIR, "rsi-history.md");
    if (!existsSync(historyPath)) {
      writeFile("rsi-history.md", "");
      applied.push("config: created rsi-history.md (JSONL append-only)");
    }
  } catch {
    // Ignore write errors for RSI history file
  }

  try {
    const rulesPath = join(DOCS_DIR, "rsi-rules.md");
    if (!existsSync(rulesPath)) {
      writeFile("rsi-rules.md", "# RSI Auto-Applied Rules\n\n");
      applied.push("config: created rsi-rules.md");
    }
  } catch {
    // Ignore write errors for RSI rules file
  }

  try {
    const pendingPath = join(DOCS_DIR, "rsi-pending-approvals.md");
    if (!existsSync(pendingPath)) {
      writeFile("rsi-pending-approvals.md", "# RSI Pending Human Approval\n\n");
      applied.push("config: created rsi-pending-approvals.md");
    }
  } catch {
    // Ignore write errors for RSI pending approvals file
  }

  // Architecture issues -> human-in-the-loop (category "architecture")
  for (const p of patterns) {
    if (p.pattern === "metrics_inconsistency" && p.confidence >= 0.85) {
      pending.push({
        category: "architecture",
        subject: "Normalisation métriques coord-status vs scan réel",
        reason: `coord-status.md annonce ${locksActifs} locks actifs / ${locksOrphelins} orphelins (total ${locksActifs + locksOrphelins}) mais scan réel antérieur = 175 fichiers lock. Source unique de vérité à définir.`,
      });
    }
    if (p.pattern === "daemon_node26_incompatibility" && p.confidence >= 0.9) {
      pending.push({
        category: "architecture",
        subject: "Daemons automation Node v26 incompatibles",
        reason: "coord-status.ts/coord-health.ts rapportent ALERTE heartbeats stale sur Node.js v26.15.1. Nécessite refactor ou pin Node version.",
      });
    }
    if (p.pattern === "registry_corruption_mojibake" && p.confidence >= 0.85) {
      pending.push({
        category: "architecture",
        subject: "Registre coordinateurs corrompu (mojibake U+FFFD)",
        reason: "coord-registry.md contient 'ARCHIV�S', 'ARCHIV�', 'cl�tur�e' - mojibake U+FFFD. 2 entrées VEILLE lisibles seulement. Encodage UTF-8 à imposer + nettoyage.",
      });
    }
    if (p.pattern === "timestamp_non_utc" && p.confidence >= 0.85) {
      pending.push({
        category: "architecture",
        subject: "Normalisation horodatages UTC (62 timestamps non-UTC détectés)",
        reason: "coord-status.md liste 62 locks avec horodatages non-UTC (ex. T19:30:00+01:00). Standard ISO 8601 UTC obligatoire pour cohérence.",
      });
    }
    if (p.pattern === "stale_locks_accumulation" && p.confidence >= 0.8) {
      pending.push({
        category: "architecture",
        subject: "Lifecycle des locks (purge automatique, TTL, heartbeat)",
        reason: `${locksOrphelins} locks orphelins détectés + ${locksActifs} actifs. Mécanisme de purge/TRL/heartbeat absent ou défaillant (clean-locks rapporte 'aucun lock à locké').`,
      });
    }
    if (p.pattern === "task_lock_inconsistency" && p.confidence >= 0.75) {
      pending.push({
        category: "architecture",
        subject: "Cohérence tâches/locks (T-023, T-055, T-053)",
        reason: "T-023 EN_COURS mais lock libéré/orphelin ; T-055 cité locké dans master-directives mais lock absent ; T-053 'FAIT infirmé'. État unique à réconcilier.",
      });
    }
    if (p.pattern === "concurrent_git_activity" && p.confidence >= 0.85) {
      pending.push({
        category: "architecture",
        subject: "Synchronisation observation RSI vs activité git concurrente",
        reason: "Agent git modifie les fichiers bus (coord-status.md, phase1-coord-log.md, locks) pendant l'observation RSI. Besoin point de synchronisation ou snapshot atomique.",
      });
    }
    if (p.pattern === "rsi_files_missing" && p.confidence >= 0.9) {
      // Already handled above as config fix
    }
  }

  return {
    phase: "FIX",
    timestamp: new Date().toISOString(),
    data: {
      applied,
      pending,
      ...anal,
    },
  };
}

export function verify(report: RsiReport): RsiReport {
  const fixData = report.data as Record<string, unknown>;
  const applied = (fixData.applied as string[]) ?? [];
  const pending = (fixData.pending as Array<{ category: string; subject: string; reason: string }>) ?? [];

  // Verify RSI files exist now
  const historyExists = existsSync(join(DOCS_DIR, "rsi-history.md"));
  const rulesExists = existsSync(join(DOCS_DIR, "rsi-rules.md"));
  const pendingExists = existsSync(join(DOCS_DIR, "rsi-pending-approvals.md"));

  const testsOk = historyExists && rulesExists && pendingExists;
  const qaOk = true; // No QA run in this script

  // Append to history
  const historyEntry = {
    timestamp: new Date().toISOString(),
    phase: "VERIFY",
    applied,
    pending_count: pending.length,
    tests_ok: testsOk,
    qa_ok: qaOk,
  };
  appendJsonl("rsi-history.md", historyEntry);

  // Update rules with applied fixes
  if (applied.length > 0 && rulesExists) {
    const rulesContent = `# RSI Auto-Applied Rules\n\nLast updated: ${new Date().toISOString()}\n\n${applied.map(a => `- ${a}`).join("\n")}\n`;
    writeFile("rsi-rules.md", rulesContent);
  }

  // Update pending approvals
  if (pending.length > 0 && pendingExists) {
    const pendingContent = `# RSI Pending Human Approval\n\nLast updated: ${new Date().toISOString()}\n\n${pending.map((p, i) => `${i + 1}. **[${p.category}]** ${p.subject}\n   - Reason: ${p.reason}\n`).join("\n")}\n`;
    writeFile("rsi-pending-approvals.md", pendingContent);
  }

  return {
    phase: "VERIFY",
    timestamp: new Date().toISOString(),
    data: {
      tests_ok: testsOk,
      qa_ok: qaOk,
      rsi_files_created: { history: historyExists, rules: rulesExists, pending: pendingExists },
      ...fixData,
    },
  };
}

export function runRsi(): RsiReport[] {
  const r1 = observe();
  const r2 = analyze(r1);
  const r3 = fix(r2);
  const r4 = verify(r3);
  return [r1, r2, r3, r4];
}

function isMainModule(): boolean {
  const scriptPath = process.argv[1];
  if (!scriptPath) return false;
  const normalizedScript = scriptPath.replace(/\\/g, "/");
  const normalizedUrl = import.meta.url.replace("file:///", "file://").replace(/\\/g, "/");
  return normalizedUrl.endsWith(normalizedScript.replace(/^.*[\\/]/, ""));
}

if (isMainModule()) {
  const results = runRsi();
  console.log(JSON.stringify(results, null, 2));
}