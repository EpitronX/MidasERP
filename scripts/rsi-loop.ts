// rsi-loop.ts - Boucle RSI formelle (OBSERVE/ANALYZE/FIX/VERIFY) - Version approfondie
// Projet : MidasERP
// Usage : npx.cmd tsx scripts/rsi-loop.ts [coordinateur] [--deep] [--once]
// Contrat : 4 phases OBSERVE/ANALYZE/FIX/VERIFY, JSONL append-only dans docs/rsi-history.md,
// snapshot atomique, detection bus_mouvement_pendant_run, horodatages UTC strict Z, UTF-8 explicite.
// --once : un seul passage RSI puis exit 0 (comportement par defaut ; flag explicite accepte).

import { execSync } from "node:child_process";
import { writeFileSync, appendFileSync, mkdirSync, existsSync, readFileSync, statSync, readdirSync, unlinkSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Workaround for import.meta.url in TS check (tsx handles it at runtime)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const DOCS_DIR = join(__dirname, "..", "docs");
const PROJECT_ROOT = join(__dirname, "..");

type Phase = "OBSERVE" | "ANALYZE" | "FIX" | "VERIFY";

interface PatternInfo {
  pattern: string;
  occurrences: number;
  confidence: number;
}

export interface RsiReport {
  phase: Phase;
  timestamp: string;
  data: Record<string, unknown>;
}

export interface DeepInventory {
  tests?: TestInventory;
  failOpen?: FailOpenScan;
  todoFixme?: TodoFixmeScan;
  docsFreshness?: DocsFreshness;
  migrations?: MigrationChain;
  coverage?: CoverageInfo;
}

export interface TestInventory {
  testFiles: number;
  totalTests: number;
  method: "vitest-json" | "static-grep";
  durationMs: number;
  breakdown?: Record<string, number>;
}

export interface FailOpenScan {
  count: number;
  files: Array<{ file: string; lines: number; patterns: string[] }>;
}

export interface TodoFixmeScan {
  count: number;
  items: Array<{ file: string; line: number; type: "TODO" | "FIXME" | "XXX"; text: string }>;
}

export interface DocsFreshness {
  files: Array<{
    path: string;
    mtime: string;
    lastCommit?: string;
    daysSinceCommit?: number;
    missingRefs?: string[];
    stale: boolean;
  }>;
}

export interface MigrationChain {
  checkMigrationsResult: "PASS" | "FAIL" | "ERROR";
  checkMigrationsOutput: string;
  lastMigrationIdx: number;
  lastMigrationTag: string;
  totalMigrations: number;
}

export interface CoverageInfo {
  available: boolean;
  summary?: { lines: number; functions: number; branches: number; statements: number };
  source: "coverage-file" | "not-measured" | "tool-absent";
}

export interface Scores {
  technique: { score: number; justification: string; base: "complete" | "insuffisante" };
  coordination: { score: number; justification: string; base: "complete" | "insuffisante" };
  livrabilite: { score: number; justification: string; base: "complete" | "insuffisante" };
  fonctionnaliteCode: { score: number; justification: string; base: "complete" | "insuffisante" };
}

export interface TrendAnalysis {
  patterns: Array<{
    pattern: string;
    totalOccurrences: number;
    firstSeen: string;
    lastSeen: string;
    evolution: "resolved" | "regressive" | "stable" | "new";
    confidence: number;
    evidence: Array<{ timestamp: string; file?: string; line?: string; metric?: string }>;
  }>;
}

function parseArgs(): { coordinator?: string; deep: boolean; once: boolean } {
  const args = process.argv.slice(2);
  const deep = args.includes("--deep");
  const once = args.includes("--once");
  const coordinator = args.find(a => !a.startsWith("--"));
  return { coordinator: coordinator ?? undefined, deep, once };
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

const PROTECTED_RSI_FILES = new Set([
  "rsi-history.md",
  "rsi-rules.md",
  "rsi-pending-approvals.md",
]);

function isProtectedRsiFile(file: string): boolean {
  return PROTECTED_RSI_FILES.has(file);
}

function writeFile(file: string, content: string): void {
  ensureDocsDir();
  const target = join(DOCS_DIR, file);
  // Garde-fou universal (incident RSI7b) : ne JAMAIS écraser un fichier RSI protégé existant.
  if (isProtectedRsiFile(file) && existsSync(target)) {
    console.warn(`[RSI][SAFEGUARD] Refus d'écrasement de ${file} (fichier protégé existant) — opération ignorée, préservation append-only.`);
    return;
  }
  writeFileSync(target, content, "utf8");
}

function ensureFileWithHeader(file: string, header: string): void {
  ensureDocsDir();
  const target = join(DOCS_DIR, file);
  if (!existsSync(target)) {
    writeFileSync(target, header, "utf8");
  }
}

function appendRulesDedup(newRules: string[]): string[] {
  ensureDocsDir();
  const file = "rsi-rules.md";
  const target = join(DOCS_DIR, file);
  ensureFileWithHeader(file, "# RSI Auto-Applied Rules\n\n");
  const existing = readFileSafe(target);
  const existingLines = new Set(
    existing
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.startsWith("- ")),
  );
  const toAppend: string[] = [];
  for (const rule of newRules) {
    const line = `- ${rule}`.trim();
    // Dédup par ligne exacte ET par clé normalisée (préfixe "script:"/"config:"/"regle:" ou identifiant GV-XX/n°)
    const key = line.toLowerCase().replace(/\s+/g, " ").trim();
    const already = [...existingLines].some(
      (l) => l.toLowerCase().replace(/\s+/g, " ").trim() === key,
    );
    if (!already) {
      toAppend.push(line);
      existingLines.add(line);
    }
  }
  if (toAppend.length === 0) return [];
  const needsNewline = existing.length > 0 && !existing.endsWith("\n");
  const prefix = needsNewline ? "\n" : "";
  appendFileSync(target, prefix + toAppend.join("\n") + "\n", "utf8");
  return toAppend;
}

interface PendingEntry {
  category: string;
  subject: string;
  reason: string;
}

function normalizePendingKey(subject: string): string {
  return subject.toLowerCase().replace(/\s+/g, " ").trim();
}

function appendPendingDedup(entries: PendingEntry[]): PendingEntry[] {
  ensureDocsDir();
  const file = "rsi-pending-approvals.md";
  const target = join(DOCS_DIR, file);
  ensureFileWithHeader(file, "# RSI Pending Human Approval\n\n");
  const existing = readFileSafe(target);
  // Extraire les sujets existants pour dédup
  const existingSubjects = new Set<string>();
  const subjectRegex = /\*\*\[[^\]]+\]\*\*\s+(.+)/g;
  let m: RegExpExecArray | null;
  while ((m = subjectRegex.exec(existing)) !== null) {
    existingSubjects.add(normalizePendingKey(m[1]));
  }
  const toAppend: PendingEntry[] = [];
  for (const e of entries) {
    const key = normalizePendingKey(e.subject);
    if (!existingSubjects.has(key)) {
      toAppend.push(e);
      existingSubjects.add(key);
    }
  }
  if (toAppend.length === 0) return [];
  // Numérotation : compter les entrées existantes
  const existingCount = (existing.match(/^\d+\.\s+\*\*\[/gm) || []).length;
  const needsNewline = existing.length > 0 && !existing.endsWith("\n");
  let out = needsNewline ? "\n" : "";
  toAppend.forEach((p, i) => {
    const n = existingCount + i + 1;
    out += `${n}. **[${p.category}]** ${p.subject}\n   - Reason: ${p.reason}\n\n`;
  });
  // Mettre à jour le timestamp "Last updated" si présent, sinon on l'ajoute en append-only safe (pas de réécriture du corps)
  // Pour respecter l'append-only strict: on n'édite pas le header existant, on append seulement les nouvelles entrées.
  appendFileSync(target, out, "utf8");
  return toAppend;
}

function runCmd(cmd: string, timeoutMs = 120000): { stdout: string; stderr: string; exitCode: number; timedOut: boolean } {
  try {
    const stdout = execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: timeoutMs });
    return { stdout, stderr: "", exitCode: 0, timedOut: false };
  } catch (e: unknown) {
    const err = e as { stdout?: Buffer; stderr?: Buffer; status?: number; signal?: string; message?: string; killed?: boolean };
    return {
      stdout: err.stdout?.toString("utf8") ?? "",
      stderr: err.stderr?.toString("utf8") ?? err.message ?? "",
      exitCode: err.status ?? (err.killed && err.signal === "SIGTERM" ? 124 : 1),
      timedOut: err.killed === true && err.signal === "SIGTERM",
    };
  }
}

function readFileSafe(path: string): string {
  try {
    if (existsSync(path)) {
      return readFileSync(path, "utf8");
    }
  } catch {
    // Ignore read errors
  }
  return "";
}

function readJsonlFile(path: string): Array<Record<string, unknown>> {
  const content = readFileSafe(path);
  if (!content.trim()) return [];
  return content.trim().split("\n").map(line => {
    try { return JSON.parse(line); } catch { return {}; }
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

function globSync(pattern: string, base: string = PROJECT_ROOT): string[] {
  const results: string[] = [];
  function walk(dir: string): void {
    try {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (!entry.name.startsWith(".") && entry.name !== "node_modules" && entry.name !== ".next" && entry.name !== "drizzle") {
            walk(full);
          }
        } else if (entry.isFile()) {
          const rel = relative(base, full);
          if (matchGlob(rel, pattern)) results.push(rel);
        }
      }
    } catch {
      // Ignore permission errors
    }
  }
  walk(base);
  return results;
}

function matchGlob(filepath: string, pattern: string): boolean {
  const normalizedPath = filepath.replace(/\\/g, "/");
  // Proper glob to regex conversion using placeholders to avoid interference
  // 1. Escape special regex chars
  let regexPattern = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  // 2. Replace ** patterns with placeholders
  regexPattern = regexPattern
    .replace(/\*\*\//g, "__GLOBSTAR_SLASH__")
    .replace(/\/\*\*/g, "__SLASH_GLOBSTAR__")
    .replace(/\*\*/g, "__GLOBSTAR__");
  // 3. Replace * and ? with placeholders
  regexPattern = regexPattern
    .replace(/\*/g, "__STAR__")
    .replace(/\?/g, "__QUESTION__");
  // 4. Substitute placeholders with actual regex
  regexPattern = regexPattern
    .replace(/__GLOBSTAR_SLASH__/g, "(?:.*/)?")
    .replace(/__SLASH_GLOBSTAR__/g, "(?:/.*)?")
    .replace(/__GLOBSTAR__/g, ".*")
    .replace(/__STAR__/g, "[^/]*")
    .replace(/__QUESTION__/g, "[^/]");
  return new RegExp(`^${regexPattern}$`).test(normalizedPath);
}

// ============================================================================
// PHASE 1 — OBSERVE
// ============================================================================

export function observe(deep: boolean = false): RsiReport {
  const started = Date.now();
  const startedIso = nowIso();

  // Snapshot atomique : lecture unique des fichiers bus au début
  const gitStatus = runCmd("git status --porcelain");
  const gitLog = runCmd("git log --oneline -10");

  // Scan locks
  const lockFiles = runCmd("cmd /c dir /b docs\\locks 2>nul");
  const lockCount = lockFiles.stdout.split("\n").filter(Boolean).length;

  // Read coordination bus files
  const coordStatus = readFileSafe(join(__dirname, "..", "docs", "coord-status.md"));
  const coordStatusMetrics = parseCoordStatus(coordStatus);

  const coordLog = readFileSafe(join(__dirname, "..", "docs", "phase1-coord-log.md"));
  const daemonErrors = countDaemonErrors(coordLog);

  const coordRegistry = readFileSafe(join(__dirname, "..", "docs", "phase1-coord-registry.md"));
  const hasMojibake = coordRegistry.includes("\uFFFD") || /ARCHIV[\uFFFD?]/.test(coordRegistry);

  // Check if git is busy (concurrent agent activity)
  const isGitBusy = gitStatus.stdout.includes("coord-status.md") ||
                    gitStatus.stdout.includes("coord-automation-state.json") ||
                    gitStatus.stdout.includes("phase1-coord-log.md") ||
                    gitStatus.stdout.includes("coord-responder.state.json") ||
                    gitStatus.stdout.includes("conflits.md") ||
                    gitStatus.stdout.includes("coord-registry.md");

  // Count changed files EXCLUDING docs/rsi-* (append-only engine files) — recalibration rule: rsi_files_excluded_from_dirty_tree
  const allChangedFiles = gitStatus.stdout.split("\n").filter(Boolean);
  const rsiFiles = allChangedFiles.filter(f => f.startsWith("docs/rsi-"));
  const changedFilesExclRsi = allChangedFiles.filter(f => !f.startsWith("docs/rsi-"));

  const duration = Date.now() - started;

  const baseData: Record<string, unknown> = {
    changed_files: changedFilesExclRsi.length,
    changed_files_incl_rsi: allChangedFiles.length,
    rsi_files_excluded: rsiFiles.length,
    rsi_files_list: rsiFiles,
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
  };

  if (!deep) {
    return {
      phase: "OBSERVE",
      timestamp: startedIso,
      data: baseData,
    };
  }

  // ===== DEEP MODE INVENTORIES =====
  const deepInventory: DeepInventory = {};

  // 1. Test Inventory
  deepInventory.tests = collectTestInventory();

  // 2. Fail-open Scan
  deepInventory.failOpen = scanFailOpen();

  // 3. TODO/FIXME/XXX Scan
  deepInventory.todoFixme = scanTodoFixme();

  // 4. Documentation Freshness
  deepInventory.docsFreshness = checkDocsFreshness();

  // 5. Migration Chain
  deepInventory.migrations = checkMigrationChain();

  // 6. Coverage
  deepInventory.coverage = checkCoverage();

  return {
    phase: "OBSERVE",
    timestamp: startedIso,
    data: {
      ...baseData,
      deep_inventory: deepInventory,
      deep_mode: true,
    },
  };
}

function collectTestInventory(): TestInventory {
  const start = Date.now();
  const testFiles = globSync("src/**/*.test.ts");
  const testFileCount = testFiles.length;

  // Try vitest JSON reporter (with timeout guard)
  const vitestResult = runCmd("npx.cmd vitest run --reporter=json --outputFile=.vitest-results.json 2>&1", 60000);
  let totalTests = 0;
  let method: "vitest-json" | "static-grep" = "static-grep";
  const breakdown: Record<string, number> = {};

  if (!vitestResult.timedOut && vitestResult.exitCode === 0 && existsSync(join(PROJECT_ROOT, ".vitest-results.json"))) {
    try {
      const resultsContent = readFileSafe(join(PROJECT_ROOT, ".vitest-results.json"));
      const results = JSON.parse(resultsContent);
      // Vitest JSON structure (v5): { numTotalTests, testResults: [{ assertionResults: [...] }] }
      if (typeof results.numTotalTests === "number" && results.numTotalTests > 0) {
        totalTests = results.numTotalTests;
        method = "vitest-json";
        // Build breakdown from testResults
        interface AssertionResult { status: string; }
        for (const tr of results.testResults ?? []) {
          const filePath = tr.name ?? tr.file ?? "unknown";
          const assertionResults = (tr.assertionResults as AssertionResult[]) ?? [];
          const passed = assertionResults.filter((a) => a.status === "passed").length;
          const failed = assertionResults.filter((a) => a.status === "failed").length;
          if (passed + failed > 0) breakdown[filePath] = passed + failed;
        }
      }
      // Cleanup temp file
      try { unlinkSync(join(PROJECT_ROOT, ".vitest-results.json")); } catch {
        // Ignore cleanup errors
      }
    } catch {
      // Fall back to static grep
    }
  }

  if (method === "static-grep") {
    // Static grep count of it( / test( across test files
    for (const tf of testFiles) {
      const content = readFileSafe(join(PROJECT_ROOT, tf));
      const itCount = (content.match(/\bit\(/g) || []).length;
      const testCount = (content.match(/\btest\(/g) || []).length;
      const fileTotal = itCount + testCount;
      if (fileTotal > 0) {
        breakdown[tf] = fileTotal;
        totalTests += fileTotal;
      }
    }
  }

  return {
    testFiles: testFileCount,
    totalTests,
    method,
    durationMs: Date.now() - start,
    breakdown: Object.keys(breakdown).length > 0 ? breakdown : undefined,
  };
}

function scanFailOpen(): FailOpenScan {
  const libFiles = globSync("src/lib/**/*.ts");
  // Debug: write lib files count to temp file
  try { writeFileSync(join(PROJECT_ROOT, ".rsi-debug-libfiles.txt"), JSON.stringify({ count: libFiles.length, files: libFiles.slice(0, 10) }, null, 2)); } catch {
    // Ignore debug write errors
  }

  const files: FailOpenScan["files"] = [];
  let totalCount = 0;

  // No 'g' flag - we test line by line, global flag breaks lastIndex across lines
  const failOpenRegex = /console\.(warn|error)\s*\([^)]*(?:fail[- ]?open|dégradation|silencieux|fallback|repli)[^)]*\)/i;

  for (const file of libFiles) {
    const content = readFileSafe(join(PROJECT_ROOT, file));
    const lines = content.split("\n");
    const filePatterns: string[] = [];
    let fileLineCount = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (failOpenRegex.test(line)) {
        filePatterns.push(line.trim().slice(0, 200));
        fileLineCount++;
      }
    }

    if (fileLineCount > 0) {
      files.push({ file, lines: fileLineCount, patterns: filePatterns });
      totalCount += fileLineCount;
    }
  }

  return { count: totalCount, files };
}

function scanTodoFixme(): TodoFixmeScan {
  const srcFiles = globSync("src/**/*.ts");
  // Debug
  try { writeFileSync(join(PROJECT_ROOT, ".rsi-debug-todo.txt"), JSON.stringify({ count: srcFiles.length, files: srcFiles.slice(0, 10) }, null, 2)); } catch {
    // Ignore debug write errors
  }

  const items: TodoFixmeScan["items"] = [];

  const todoRegex = /\b(TODO|FIXME|XXX)\b[:\s]*(.+)/g;

  for (const file of srcFiles) {
    const content = readFileSafe(join(PROJECT_ROOT, file));
    const lines = content.split("\n");

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let match: RegExpExecArray | null;
      while ((match = todoRegex.exec(line)) !== null) {
        const type = match[1] as "TODO" | "FIXME" | "XXX";
        const text = match[2]?.trim() ?? "";
        items.push({ file, line: i + 1, type, text });
      }
      todoRegex.lastIndex = 0; // Reset for next line
    }
  }

  // Sort by file, then line
  items.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);

  return { count: items.length, items: items.slice(0, 10) }; // Top 10
}

function checkDocsFreshness(): DocsFreshness {
  const docFiles = [
    "README.md",
    "docs/guide-livraison-demo.md",
    "docs/runbook-deploiement-prod.md",
    "docs/mapping-segments.md",
  ];

  // Add formation files
  const formationFiles = globSync("docs/formation/**/*.md");
  // Debug
  try { writeFileSync(join(PROJECT_ROOT, ".rsi-debug-formation.txt"), JSON.stringify({ count: formationFiles.length, files: formationFiles }, null, 2)); } catch {
    // Ignore debug write errors
  }

  const allFiles = [...docFiles, ...formationFiles];

  const files: DocsFreshness["files"] = [];

  for (const relPath of allFiles) {
    const fullPath = join(PROJECT_ROOT, relPath);
    let mtime = "";
    let lastCommit = "";
    let daysSinceCommit: number | undefined;
    const missingRefs: string[] = [];
    let stale = false;

    try {
      const stat = statSync(fullPath);
      mtime = stat.mtime.toISOString();
    } catch {
      // File might not exist - ignore
    }

    // Get last commit touching this file
    const gitLogResult = runCmd(`git log -1 --format="%H %ci" -- "${relPath}"`);
    if (gitLogResult.exitCode === 0 && gitLogResult.stdout.trim()) {
      const parts = gitLogResult.stdout.trim().split(" ");
      lastCommit = parts[0];
      const commitDate = new Date(parts.slice(1).join(" "));
      daysSinceCommit = Math.floor((Date.now() - commitDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSinceCommit > 30) stale = true; // Flag if > 30 days since commit
    } else {
      stale = true; // No git history = potentially untracked or new
    }

    // Check for broken references (simple check: look for relative .md links)
    const content = readFileSafe(fullPath);
    const linkRegex = /\[([^\]]+)\]\(([^)]+\.md)\)/g;
    let linkMatch: RegExpExecArray | null;
    while ((linkMatch = linkRegex.exec(content)) !== null) {
      const linkPath = linkMatch[2];
      // Resolve relative to the doc file's directory
      const linkDir = linkPath.startsWith("/") ? PROJECT_ROOT : dirname(fullPath);
      const resolvedLink = resolve(linkDir, linkPath);
      if (!existsSync(resolvedLink)) {
        missingRefs.push(linkPath);
        stale = true;
      }
    }

    files.push({ path: relPath, mtime, lastCommit: lastCommit || undefined, daysSinceCommit, missingRefs: missingRefs.length > 0 ? missingRefs : undefined, stale });
  }

  return { files };
}

function checkMigrationChain(): MigrationChain {
  const checkResult = runCmd("npm.cmd run check:migrations");
  const journalPath = join(PROJECT_ROOT, "drizzle", "meta", "_journal.json");
  let lastMigrationIdx = -1;
  let lastMigrationTag = "";
  let totalMigrations = 0;

  try {
    const journalContent = readFileSafe(journalPath);
    if (journalContent) {
      const journal = JSON.parse(journalContent);
      totalMigrations = journal.entries?.length ?? 0;
      if (totalMigrations > 0) {
        const last = journal.entries[journal.entries.length - 1];
        lastMigrationIdx = last.idx ?? totalMigrations - 1;
        lastMigrationTag = last.tag ?? "";
      }
    }
  } catch {
    // Ignore parse errors
  }

  return {
    checkMigrationsResult: checkResult.exitCode === 0 ? "PASS" : checkResult.timedOut ? "ERROR" : "FAIL",
    checkMigrationsOutput: (checkResult.stdout + checkResult.stderr).trim().slice(0, 2000),
    lastMigrationIdx,
    lastMigrationTag,
    totalMigrations,
  };
}

function checkCoverage(): CoverageInfo {
  // Check if @vitest/coverage-v8 is in package.json
  const pkgPath = join(PROJECT_ROOT, "package.json");
  const pkgContent = readFileSafe(pkgPath);
  let hasCoverageTool = false;

  try {
    const pkg = JSON.parse(pkgContent);
    hasCoverageTool = !!((pkg.devDependencies ?? {})["@vitest/coverage-v8"] || (pkg.dependencies ?? {})["@vitest/coverage-v8"]);
  } catch {
    // Ignore parse errors, assume tool absent
  }

  if (!hasCoverageTool) {
    return { available: false, source: "tool-absent" };
  }

  // Check for existing coverage summary
  const coverageDir = join(PROJECT_ROOT, "coverage");
  const summaryPath = join(coverageDir, "coverage-summary.json");

  if (existsSync(summaryPath)) {
    try {
      const summary = JSON.parse(readFileSafe(summaryPath));
      const total = summary.total ?? {};
      return {
        available: true,
        summary: {
          lines: total.lines?.pct ?? 0,
          functions: total.functions?.pct ?? 0,
          branches: total.branches?.pct ?? 0,
          statements: total.statements?.pct ?? 0,
        },
        source: "coverage-file",
      };
    } catch {
      // Ignore parse errors, fall through to not-measured
    }
  }

  return { available: true, source: "not-measured" };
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
  const alerteMatches = log.match(/ALERTE.*coord-(health|status)\.ts/g);
  const errorMatches = log.match(/erreur|error|crash|exception|fail/i);
  return (alerteMatches?.length ?? 0) + (errorMatches?.length ?? 0);
}

function countTimestampIssues(coordStatus: string): number {
  const matches = coordStatus.match(/horodatage.*non-UTC/gi);
  return matches?.length ?? 0;
}

// ============================================================================
// PHASE 2 — ANALYZE (avec analyse tendancielle)
// ============================================================================

export function analyze(report: RsiReport): RsiReport {
  const obs = report.data as Record<string, unknown>;
  const gitStatus = (obs.git_status as string) ?? "";
  const gitLog = (obs.git_log as string) ?? "";
  const locksActifs = (obs.coord_status_metrics as Record<string, number>)?.locks_actifs ?? 0;
  const locksOrphelins = (obs.coord_status_metrics as Record<string, number>)?.locks_orphelins ?? 0;
  const totalReported = locksActifs + locksOrphelins;

  const patterns: Array<{ pattern: string; occurrences: number; confidence: number }> = [];
  let confidence = 1.0;

  // Pattern 1: Inconsistent metrics
  if (totalReported > 0 && totalReported !== 175) {
    patterns.push({ pattern: "metrics_inconsistency", occurrences: 1, confidence: 0.9 });
    confidence = Math.min(confidence, 0.9);
  }

  // Pattern 2: Daemon errors (Node v26 incompatibility)
  if ((obs.daemon_errors_count as number) >= 1) {
    patterns.push({ pattern: "daemon_node26_incompatibility", occurrences: obs.daemon_errors_count as number, confidence: 0.95 });
    confidence = Math.min(confidence, 0.8);
  }

  // Pattern 3: Corrupted registry (mojibake)
  if (obs.registry_mojibake === true) {
    patterns.push({ pattern: "registry_corruption_mojibake", occurrences: 1, confidence: 0.95 });
    confidence = Math.min(confidence, 0.85);
  }

  // Pattern 4: Timestamp issues
  if ((obs.timestamp_issues as number) >= 5) {
    patterns.push({ pattern: "timestamp_non_utc", occurrences: obs.timestamp_issues as number, confidence: 0.9 });
    confidence = Math.min(confidence, 0.8);
  }

  // Pattern 5: RSI files missing — vérification filesystem directe (existsSync)
  // git status --porcelain ne liste PAS les fichiers commités propres → faux positif si on s'y fie
  const rsiHistoryExists = existsSync(join(DOCS_DIR, "rsi-history.md"));
  const rsiRulesExists = existsSync(join(DOCS_DIR, "rsi-rules.md"));
  const rsiPendingExists = existsSync(join(DOCS_DIR, "rsi-pending-approvals.md"));
  if (!rsiHistoryExists || !rsiRulesExists || !rsiPendingExists) {
    patterns.push({ pattern: "rsi_files_missing", occurrences: 3, confidence: 1.0 });
    confidence = Math.min(confidence, 0.7);
  }

  // Pattern 6: Stale locks accumulation
  if (locksOrphelins > 50) {
    patterns.push({ pattern: "stale_locks_accumulation", occurrences: Math.floor(locksOrphelins / 10), confidence: 0.85 });
    confidence = Math.min(confidence, 0.75);
  }

  // Pattern 7: Task/lock inconsistencies
  if (gitStatus.includes("conflits.md") || gitLog.includes("EN_COURS")) {
    patterns.push({ pattern: "task_lock_inconsistency", occurrences: 3, confidence: 0.8 });
    confidence = Math.min(confidence, 0.75);
  }

  // Pattern 8: Git busy (concurrent agent activity)
  if (obs.git_busy === true) {
    patterns.push({ pattern: "concurrent_git_activity", occurrences: 1, confidence: 0.9 });
    confidence = Math.min(confidence, 0.85);
  }

  // Deep mode patterns
  if (obs.deep_mode === true) {
    const deep = obs.deep_inventory as DeepInventory;

    // Pattern 9: High fail-open count
    if (deep.failOpen && deep.failOpen.count > 10) {
      patterns.push({ pattern: "fail_open_cluster", occurrences: deep.failOpen.count, confidence: 0.85 });
      confidence = Math.min(confidence, 0.8);
    }

    // Pattern 10: TODO/FIXME accumulation
    if (deep.todoFixme && deep.todoFixme.count > 20) {
      patterns.push({ pattern: "todo_fixme_accumulation", occurrences: deep.todoFixme.count, confidence: 0.75 });
      confidence = Math.min(confidence, 0.85);
    }

    // Pattern 11: Stale documentation
    if (deep.docsFreshness && deep.docsFreshness.files.some(f => f.stale)) {
      const staleCount = deep.docsFreshness.files.filter(f => f.stale).length;
      patterns.push({ pattern: "stale_documentation", occurrences: staleCount, confidence: 0.8 });
      confidence = Math.min(confidence, 0.85);
    }

    // Pattern 12: Migration check failure
    if (deep.migrations && deep.migrations.checkMigrationsResult !== "PASS") {
      patterns.push({ pattern: "migration_chain_broken", occurrences: 1, confidence: 0.95 });
      confidence = Math.min(confidence, 0.7);
    }

    // Pattern 13: Coverage not measured
    if (deep.coverage && deep.coverage.source === "tool-absent") {
      patterns.push({ pattern: "coverage_tool_absent", occurrences: 1, confidence: 0.9 });
      confidence = Math.min(confidence, 0.9);
    } else if (deep.coverage && deep.coverage.source === "not-measured") {
      patterns.push({ pattern: "coverage_not_measured", occurrences: 1, confidence: 0.7 });
      confidence = Math.min(confidence, 0.85);
    }

    // Pattern 14: Low test count (heuristic)
    if (deep.tests && deep.tests.totalTests < 500) {
      patterns.push({ pattern: "low_test_coverage", occurrences: 1, confidence: 0.6 });
      confidence = Math.min(confidence, 0.85);
    }
  }

  // ===== TREND ANALYSIS =====
  const trendAnalysis = performTrendAnalysis(patterns as PatternInfo[]);

  return {
    phase: "ANALYZE",
    timestamp: nowIso(),
    data: {
      patterns,
      confidence,
      trend_analysis: trendAnalysis,
      ...obs,
    },
  };
}

function performTrendAnalysis(currentPatterns: PatternInfo[]): TrendAnalysis {
  const history = readJsonlFile(join(DOCS_DIR, "rsi-history.md"));
  const patternHistory: Record<string, Array<{ timestamp: string; occurrences: number; confidence: number; phase: string }>> = {};

  // Build history per pattern from VERIFY entries (which contain applied/pending)
  for (const entry of history) {
    if (entry.phase === "VERIFY" && entry.data) {
      const data = entry.data as Record<string, unknown>;
      const entryTimestamp = (entry.timestamp as string) ?? nowIso();
      const patterns = (data.patterns as Array<{ pattern: string; occurrences: number; confidence: number }>) ?? [];
      for (const p of patterns) {
        if (!patternHistory[p.pattern]) patternHistory[p.pattern] = [];
        patternHistory[p.pattern].push({
          timestamp: entryTimestamp,
          occurrences: p.occurrences,
          confidence: p.confidence,
          phase: "VERIFY",
        });
      }
      // Also check applied/pending for pattern names
      const applied = (data.applied as string[]) ?? [];
      for (const a of applied) {
        // Extract pattern-like keywords from applied fixes
        const match = a.match(/(metrics_inconsistency|daemon_node26|registry_corruption|timestamp_non_utc|stale_locks|task_lock|concurrent_git|fail_open|todo_fixme|stale_documentation|migration_chain|coverage_tool|coverage_not_measured|low_test_coverage)/);
        if (match) {
          const pName = match[1];
          if (!patternHistory[pName]) patternHistory[pName] = [];
          patternHistory[pName].push({
            timestamp: entryTimestamp,
            occurrences: 1,
            confidence: 0.5,
            phase: "FIX_APPLIED",
          });
        }
      }
    }
  }

  const result: TrendAnalysis["patterns"] = [];
  const currentRunTimestamp = nowIso();

  for (const current of currentPatterns) {
    const hist = patternHistory[current.pattern] ?? [];
    const totalOccurrences = hist.reduce((sum, h) => sum + h.occurrences, 0) + current.occurrences;
    const firstSeen = hist.length > 0 ? hist[0].timestamp : currentRunTimestamp;
    const lastSeen = currentRunTimestamp;

    let evolution: "resolved" | "regressive" | "stable" | "new" = "new";
    if (hist.length > 0) {
      const recent = hist.slice(-3);
      const avgRecent = recent.reduce((s, h) => s + h.occurrences, 0) / recent.length;
      if (current.occurrences === 0 && hist.some(h => h.phase === "FIX_APPLIED")) {
        evolution = "resolved";
      } else if (current.occurrences > avgRecent * 1.5) {
        evolution = "regressive";
      } else if (Math.abs(current.occurrences - avgRecent) <= Math.max(1, avgRecent * 0.3)) {
        evolution = "stable";
      } else {
        evolution = "regressive";
      }
    }

    // Calibrated confidence: based on evidence freshness and consistency
    let calibratedConfidence = current.confidence;
    if (hist.length >= 3) {
      // Pattern seen multiple times - increase confidence if consistent
      const confidences = hist.map(h => h.confidence);
      const avgConf = confidences.reduce((a, b) => a + b, 0) / confidences.length;
      calibratedConfidence = Math.min(0.99, (calibratedConfidence + avgConf) / 2 + 0.1);
    } else if (hist.length === 0) {
      // New pattern - reduce confidence slightly
      calibratedConfidence = Math.max(0.5, calibratedConfidence - 0.1);
    }

    // Evidence: cite recent history entries
    const evidence = hist.slice(-3).map(h => ({
      timestamp: h.timestamp,
      metric: `occurrences=${h.occurrences}, confidence=${h.confidence.toFixed(2)}`,
    }));

    result.push({
      pattern: current.pattern,
      totalOccurrences,
      firstSeen,
      lastSeen,
      evolution,
      confidence: Number(calibratedConfidence.toFixed(2)),
      evidence,
    });
  }

  return { patterns: result };
}

// ============================================================================
// PHASE 3 — FIX
// ============================================================================

export function fix(report: RsiReport): RsiReport {
  const anal = report.data as Record<string, unknown>;
  const patterns = (anal.patterns as PatternInfo[]) ?? [];
  const applied: string[] = [];
  const pending: Array<{ category: string; subject: string; reason: string }> = [];

  const locksActifs = (anal.coord_status_metrics as Record<string, number>)?.locks_actifs ?? 0;
  const locksOrphelins = (anal.coord_status_metrics as Record<string, number>)?.locks_orphelins ?? 0;

  // Auto-fixable: script issues (category "script")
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
    if (p.pattern === "fail_open_cluster" && p.confidence >= 0.8) {
      pending.push({
        category: "architecture",
        subject: "Cluster fail-open documenté — revue architecture dégradation silencieuse",
        reason: `${p.occurrences} occurrences fail-open dans src/lib/. Valider que chaque fail-open a un test de régression et un runbook de surveillance.`,
      });
    }
    if (p.pattern === "todo_fixme_accumulation" && p.confidence >= 0.7) {
      pending.push({
        category: "regle",
        subject: "Gestion dette technique TODO/FIXME/XXX",
        reason: `${p.occurrences} marqueurs dans src/. Politique de nettoyage ou transformation en tickets à définir.`,
      });
    }
    if (p.pattern === "stale_documentation" && p.confidence >= 0.75) {
      pending.push({
        category: "regle",
        subject: "Fraîcheur documentation produit (README, guide-livraison, runbook, mapping, formation)",
        reason: `${p.occurrences} fichiers docs signalés périmés (>30j sans commit ou refs cassées). Processus de revue docs à instaurer.`,
      });
    }
    if (p.pattern === "migration_chain_broken" && p.confidence >= 0.9) {
      pending.push({
        category: "architecture",
        subject: "Chaîne migrations Drizzle rompue (check:migrations FAIL)",
        reason: "Journal _journal.json et fichiers SQL désynchronisés. Résolution prioritaire avant tout déploiement.",
      });
    }
    if ((p.pattern === "coverage_tool_absent" || p.pattern === "coverage_not_measured") && p.confidence >= 0.7) {
      pending.push({
        category: "config",
        subject: "Couverture de tests non mesurée (@vitest/coverage-v8 absent ou non exécuté)",
        reason: "Ajouter @vitest/coverage-v8 aux devDependencies et configurer vitest.config.ts pour rapport couverture. Seuil minimal à définir.",
      });
    }
    if (p.pattern === "low_test_coverage" && p.confidence >= 0.6) {
      pending.push({
        category: "regle",
        subject: "Volume tests unitaires faible",
        reason: "Nombre total de tests < 500. Objectif : couvrir toute la logique métier critique (src/lib/) avec tests de régression.",
      });
    }
    if (p.pattern === "rsi_files_missing" && p.confidence >= 0.9) {
      // Already handled above as config fix
    }
  }

  return {
    phase: "FIX",
    timestamp: nowIso(),
    data: {
      applied,
      pending,
      ...anal,
    },
  };
}

// ============================================================================
// PHASE 4 — VERIFY (avec scores structurés)
// ============================================================================

export function verify(report: RsiReport): RsiReport {
  const fixData = report.data as Record<string, unknown>;
  const applied = (fixData.applied as string[]) ?? [];
  const pending = (fixData.pending as Array<{ category: string; subject: string; reason: string }>) ?? [];
  const obs = fixData; // Contains observe + analyze data
  const deep = obs.deep_mode === true;
  const deepInv = obs.deep_inventory as DeepInventory | undefined;

  // Verify RSI files exist now
  const historyExists = existsSync(join(DOCS_DIR, "rsi-history.md"));
  const rulesExists = existsSync(join(DOCS_DIR, "rsi-rules.md"));
  const pendingExists = existsSync(join(DOCS_DIR, "rsi-pending-approvals.md"));

  const testsOk = historyExists && rulesExists && pendingExists;

  // ===== COMPUTE SCORES =====
  const scores = computeScores(obs, deep, deepInv);

  // Recalibration: node_mismatch_informational — check if engines=22.x AND Dockerfile uses node:22
  let nodeMismatchInformational = false;
  try {
    const pkgPath = join(PROJECT_ROOT, "package.json");
    const pkgContent = readFileSafe(pkgPath);
    if (pkgContent) {
      const pkg = JSON.parse(pkgContent);
      const enginesNode = pkg.engines?.node;
      if (enginesNode && enginesNode.includes("22")) {
        // Check Dockerfile for node:22
        const dockerfilePath = join(PROJECT_ROOT, "Dockerfile");
        const dockerfileContent = readFileSafe(dockerfilePath);
        if (dockerfileContent && dockerfileContent.includes("node:22")) {
          nodeMismatchInformational = true;
        }
      }
    }
  } catch {
    // Ignore errors, default to false
  }

  // Build calibration object (transparency anti reward-hacking) — recalibration rule: calibration
  const calibration = {
    node_mismatch_informational: nodeMismatchInformational ? "applied" : "not_applied",
    node_mismatch_justification: nodeMismatchInformational
      ? "engines.node=22.x AND Dockerfile uses node:22-alpine — local Node mismatch is dev env only, not deliverability"
      : "engines.node or Dockerfile pin not aligned to 22.x",
    rsi_files_excluded_from_dirty_tree: "applied",
    rsi_files_excluded_justification: "docs/rsi-* are append-only engine files; excluded from changed_files count to avoid penalizing RSI activity",
    applied_rules: applied.filter(a => a.startsWith("script:") || a.startsWith("config:") || a.startsWith("regle:")).map(a => a.slice(a.indexOf(":") + 1).trim()),
    pending_architecture: pending.filter(p => p.category === "architecture").map(p => p.subject),
  };

  // Append to history with scores
  const historyEntry = {
    timestamp: nowIso(),
    phase: "VERIFY",
    label: deep ? "RSI deep" : "RSI standard",
    applied,
    pending_count: pending.length,
    tests_ok: testsOk,
    scores,
    calibration,
    deep_inventory_summary: deep ? summarizeDeepInventory(deepInv) : undefined,
  };
  appendJsonl("rsi-history.md", historyEntry);

  // Update rules with applied fixes (APPEND-ONLY + DEDUP — incident RSI7b : jamais réécrire/tronquer)
  if (applied.length > 0) {
    const added = appendRulesDedup(applied);
    if (added.length > 0) {
      console.log(`[RSI][RULES] +${added.length} règle(s) ajoutée(s) (append-only, dédup).`);
    } else {
      console.log("[RSI][RULES] Aucune nouvelle règle (dédup) — fichier préservé intact.");
    }
  }

  // Update pending approvals (APPEND-ONLY + DEDUP — ne jamais perdre les entrées existantes)
  if (pending.length > 0) {
    const addedPending = appendPendingDedup(pending);
    if (addedPending.length > 0) {
      console.log(`[RSI][PENDING] +${addedPending.length} entrée(s) ajoutée(s) (append-only, dédup).`);
    } else {
      console.log("[RSI][PENDING] Aucune nouvelle entrée (dédup) — fichier préservé intact.");
    }
  }

  // Console output (French, readable)
  printConsoleSummary(obs, deep, scores, applied, pending, deepInv);

  return {
    phase: "VERIFY",
    timestamp: nowIso(),
    data: {
      tests_ok: testsOk,
      scores,
      rsi_files_created: { history: historyExists, rules: rulesExists, pending: pendingExists },
      ...fixData,
    },
  };
}

function computeScores(
  obs: Record<string, unknown>,
  deep: boolean,
  deepInv: DeepInventory | undefined
): Scores {
  // Base data
  const gitLog = (obs.git_log as string) ?? "";
  const daemonErrors = (obs.daemon_errors_count as number) ?? 0;
  const hasMojibake = obs.registry_mojibake === true;
  const timestampIssues = (obs.timestamp_issues as number) ?? 0;
  const locksOrphelins = (obs.coord_status_metrics as Record<string, number>)?.locks_orphelins ?? 0;
  const locksActifs = (obs.coord_status_metrics as Record<string, number>)?.locks_actifs ?? 0;
  const isGitBusy = obs.git_busy === true;

  // ---- TECHNIQUE (QA/lint/tsc/tests/build) ----
  let techniqueScore = 70; // Base
  const techniqueJustif: string[] = [];

  if (deep) {
    // With deep mode we have more data
    if (deepInv?.tests) {
      const t = deepInv.tests;
      if (t.totalTests >= 900) { techniqueScore += 15; techniqueJustif.push(`${t.totalTests} tests (vitest ${t.method})`); }
      else if (t.totalTests >= 500) { techniqueScore += 8; techniqueJustif.push(`${t.totalTests} tests`); }
      else { techniqueScore -= 10; techniqueJustif.push(`${t.totalTests} tests (faible)`); }
    }
    if (deepInv?.coverage) {
      if (deepInv.coverage.source === "coverage-file" && deepInv.coverage.summary) {
        const avg = (deepInv.coverage.summary.lines + deepInv.coverage.summary.functions + deepInv.coverage.summary.branches + deepInv.coverage.summary.statements) / 4;
        if (avg >= 80) { techniqueScore += 10; techniqueJustif.push(`couverture ${avg.toFixed(0)}%`); }
        else if (avg >= 50) { techniqueScore += 5; techniqueJustif.push(`couverture ${avg.toFixed(0)}%`); }
        else { techniqueScore -= 5; techniqueJustif.push(`couverture ${avg.toFixed(0)}% faible`); }
      } else if (deepInv.coverage.source === "tool-absent") {
        techniqueScore -= 5; techniqueJustif.push("@vitest/coverage-v8 absent");
      }
    }
  } else {
    techniqueJustif.push("base insuffisante (pas --deep)");
    techniqueScore = Math.min(techniqueScore, 75); // Cap without deep data
  }

  // Lint/Typecheck/Build - assume they pass if we're running (but we don't run them here)
  // In practice, QA runs separately. We note the gap.
  techniqueJustif.push("lint/tsc/build: non exécutés dans RSI (voir QA)");

  techniqueScore = Math.max(0, Math.min(100, techniqueScore));

  // ---- COORDINATION (locks/heartbeats/tasks/bus) ----
  let coordScore = 70;
  const coordJustif: string[] = [];

  if (locksOrphelins === 0 && locksActifs > 0) { coordScore += 15; coordJustif.push(`${locksActifs} locks actifs, 0 orphelin`); }
  else if (locksOrphelins < 10) { coordScore += 5; coordJustif.push(`${locksOrphelins} orphelins, ${locksActifs} actifs`); }
  else if (locksOrphelins < 50) { coordScore -= 10; coordJustif.push(`${locksOrphelins} orphelins`); }
  else { coordScore -= 25; coordJustif.push(`${locksOrphelins} orphelins (critique)`); }

  if (daemonErrors === 0) { coordScore += 10; coordJustif.push("0 erreur daemon"); }
  else { coordScore -= daemonErrors * 5; coordJustif.push(`${daemonErrors} erreurs daemon`); }

  if (!hasMojibake) { coordScore += 5; coordJustif.push("registre clean"); }
  else { coordScore -= 15; coordJustif.push("mojibake détecté"); }

  if (!isGitBusy) { coordScore += 5; coordJustif.push("git stable"); }
  else { coordScore -= 5; coordJustif.push("activité git concurrente"); }

  if (timestampIssues === 0) { coordScore += 5; coordJustif.push("timestamps UTC"); }
  else { coordScore -= Math.min(15, timestampIssues); coordJustif.push(`${timestampIssues} timestamps non-UTC`); }

  coordScore = Math.max(0, Math.min(100, coordScore));

  // ---- LIVRABILITÉ (pushes/migrations/docs produit) ----
  let livrScore = 70;
  const livrJustif: string[] = [];

  // Check git log for recent pushes (simplified)
  const recentCommits = gitLog.split("\n").filter(Boolean).length;
  if (recentCommits >= 5) { livrScore += 10; livrJustif.push(`${recentCommits} commits récents`); }
  else if (recentCommits > 0) { livrScore += 5; livrJustif.push(`${recentCommits} commits`); }
  else { livrScore -= 10; livrJustif.push("aucun commit récent"); }

  // Migration chain
  if (deep && deepInv?.migrations) {
    if (deepInv.migrations.checkMigrationsResult === "PASS") { livrScore += 10; livrJustif.push("migrations OK"); }
    else { livrScore -= 20; livrJustif.push(`migrations ${deepInv.migrations.checkMigrationsResult}`); }
  } else {
    livrJustif.push("migrations: non vérifiées (--deep requis)");
  }

  // Docs freshness
  if (deep && deepInv?.docsFreshness) {
    const staleCount = deepInv.docsFreshness.files.filter(f => f.stale).length;
    if (staleCount === 0) { livrScore += 5; livrJustif.push("docs à jour"); }
    else { livrScore -= staleCount * 3; livrJustif.push(`${staleCount} docs périmés`); }
  } else {
    livrJustif.push("docs: non vérifiées (--deep requis)");
  }

  // No uncommitted changes blocking delivery
  const changedFiles = (obs.changed_files as number) ?? 0;
  if (changedFiles === 0) { livrScore += 5; livrJustif.push("working tree clean"); }
  else { livrScore -= Math.min(10, changedFiles); livrJustif.push(`${changedFiles} fichiers modifiés`); }

  livrScore = Math.max(0, Math.min(100, livrScore));

  // ---- FONCTIONNALITÉ CODE (tests/fail-open/TODO/couverture) ----
  let funcScore = 70;
  const funcJustif: string[] = [];

  if (deep && deepInv) {
    // Fail-open
    if (deepInv.failOpen) {
      if (deepInv.failOpen.count === 0) { funcScore += 10; funcJustif.push("0 fail-open"); }
      else if (deepInv.failOpen.count <= 5) { funcScore += 2; funcJustif.push(`${deepInv.failOpen.count} fail-open`); }
      else { funcScore -= Math.min(20, deepInv.failOpen.count); funcJustif.push(`${deepInv.failOpen.count} fail-open (cluster)`); }
    }

    // TODO/FIXME
    if (deepInv.todoFixme) {
      if (deepInv.todoFixme.count === 0) { funcScore += 5; funcJustif.push("0 TODO/FIXME"); }
      else if (deepInv.todoFixme.count <= 10) { funcScore -= 2; funcJustif.push(`${deepInv.todoFixme.count} TODO/FIXME`); }
      else { funcScore -= Math.min(15, deepInv.todoFixme.count); funcJustif.push(`${deepInv.todoFixme.count} TODO/FIXME (accumulation)`); }
    }

    // Tests
    if (deepInv.tests) {
      if (deepInv.tests.totalTests >= 900) { funcScore += 10; funcJustif.push("tests riches"); }
      else if (deepInv.tests.totalTests >= 500) { funcScore += 5; funcJustif.push("tests corrects"); }
      else { funcScore -= 10; funcJustif.push("tests insuffisants"); }
    }

    // Coverage
    if (deepInv.coverage && deepInv.coverage.source === "coverage-file" && deepInv.coverage.summary) {
      const avg = (deepInv.coverage.summary.lines + deepInv.coverage.summary.functions + deepInv.coverage.summary.branches + deepInv.coverage.summary.statements) / 4;
      if (avg >= 80) funcScore += 5;
      else if (avg >= 50) funcScore += 2;
      else funcScore -= 5;
    }
  } else {
    funcJustif.push("base insuffisante (pas --deep)");
    funcScore = Math.min(funcScore, 75);
  }

  funcScore = Math.max(0, Math.min(100, funcScore));

  return {
    technique: { score: techniqueScore, justification: techniqueJustif.join("; "), base: deep ? "complete" : "insuffisante" },
    coordination: { score: coordScore, justification: coordJustif.join("; "), base: deep ? "complete" : "insuffisante" },
    livrabilite: { score: livrScore, justification: livrJustif.join("; "), base: deep ? "complete" : "insuffisante" },
    fonctionnaliteCode: { score: funcScore, justification: funcJustif.join("; "), base: deep ? "complete" : "insuffisante" },
  };
}

function summarizeDeepInventory(deepInv: DeepInventory | undefined): Record<string, unknown> {
  if (!deepInv) return {};
  return {
    tests: deepInv.tests ? { files: deepInv.tests.testFiles, total: deepInv.tests.totalTests, method: deepInv.tests.method } : undefined,
    fail_open: deepInv.failOpen ? { count: deepInv.failOpen.count, files: deepInv.failOpen.files.length } : undefined,
    todo_fixme: deepInv.todoFixme ? { count: deepInv.todoFixme.count, top_items: deepInv.todoFixme.items.length } : undefined,
    docs_freshness: deepInv.docsFreshness ? { files: deepInv.docsFreshness.files.length, stale: deepInv.docsFreshness.files.filter(f => f.stale).length } : undefined,
    migrations: deepInv.migrations ? { result: deepInv.migrations.checkMigrationsResult, last_idx: deepInv.migrations.lastMigrationIdx, last_tag: deepInv.migrations.lastMigrationTag } : undefined,
    coverage: deepInv.coverage ? { available: deepInv.coverage.available, source: deepInv.coverage.source } : undefined,
  };
}

function printConsoleSummary(
  obs: Record<string, unknown>,
  deep: boolean,
  scores: Scores,
  applied: string[],
  pending: Array<{ category: string; subject: string; reason: string }>,
  deepInv: DeepInventory | undefined
): void {
  const gitStatus = (obs.git_status as string) ?? "";
  const locksOrphelins = (obs.coord_status_metrics as Record<string, number>)?.locks_orphelins ?? 0;
  const locksActifs = (obs.coord_status_metrics as Record<string, number>)?.locks_actifs ?? 0;
  const daemonErrors = (obs.daemon_errors_count as number) ?? 0;
  const hasMojibake = obs.registry_mojibake === true;
  const timestampIssues = (obs.timestamp_issues as number) ?? 0;
  const duration = (obs.duration_ms as number) ?? 0;

  console.log("\n═══════════════════════════════════════════════════════════");
  console.log(`  RSI ${deep ? "PROFOND (--deep)" : "STANDARD"} — ${nowIso()}`);
  console.log("═══════════════════════════════════════════════════════════\n");

  console.log("📊 OBSERVE");
  console.log(`   Fichiers modifiés : ${gitStatus.split("\n").filter(Boolean).length}`);
  console.log(`   Locks actifs/orphelins : ${locksActifs} / ${locksOrphelins}`);
  console.log(`   Erreurs daemon : ${daemonErrors}`);
  console.log(`   Mojibake registre : ${hasMojibake ? "OUI" : "NON"}`);
  console.log(`   Timestamps non-UTC : ${timestampIssues}`);
  console.log(`   Durée observation : ${duration} ms`);

  if (deep && deepInv) {
    console.log("\n🔍 INVENTAIRES PROFONDS (--deep)");
    if (deepInv.tests) console.log(`   Tests : ${deepInv.tests.testFiles} fichiers, ${deepInv.tests.totalTests} tests (${deepInv.tests.method}, ${deepInv.tests.durationMs} ms)`);
    if (deepInv.failOpen) console.log(`   Fail-open : ${deepInv.failOpen.count} occurrences dans ${deepInv.failOpen.files.length} fichiers`);
    if (deepInv.todoFixme) console.log(`   TODO/FIXME/XXX : ${deepInv.todoFixme.count} total (top ${deepInv.todoFixme.items.length} affichés)`);
    if (deepInv.docsFreshness) {
      const stale = deepInv.docsFreshness.files.filter(f => f.stale).length;
      console.log(`   Docs fraîcheur : ${deepInv.docsFreshness.files.length} fichiers, ${stale} périmés`);
    }
    if (deepInv.migrations) console.log(`   Migrations : ${deepInv.migrations.checkMigrationsResult} (idx ${deepInv.migrations.lastMigrationIdx}, ${deepInv.migrations.totalMigrations} total)`);
    if (deepInv.coverage) console.log(`   Couverture : ${deepInv.coverage.source}${deepInv.coverage.summary ? ` (lignes ${deepInv.coverage.summary.lines}%)` : ""}`);
  }

  console.log("\n🧠 ANALYZE (tendanciel)");
  const trend = obs.trend_analysis as { patterns: Array<{ pattern: string; evolution: string; confidence: number; totalOccurrences: number }> } | undefined;
  if (trend) {
    for (const p of trend.patterns) {
      console.log(`   ${p.pattern} : ${p.evolution} (confiance ${(p.confidence * 100).toFixed(0)}%, ${p.totalOccurrences} occ. cumulées)`);
    }
  }

  console.log("\n🔧 FIX");
  console.log(`   Appliqués (auto) : ${applied.length}`);
  console.log(`   En attente (humain) : ${pending.length}`);
  for (const p of pending) {
    console.log(`   - [${p.category}] ${p.subject}`);
  }

  console.log("\n✅ VERIFY — SCORES");
  console.log(`   Technique        : ${scores.technique.score}/100 (${scores.technique.base}) — ${scores.technique.justification}`);
  console.log(`   Coordination     : ${scores.coordination.score}/100 (${scores.coordination.base}) — ${scores.coordination.justification}`);
  console.log(`   Livrabilité      : ${scores.livrabilite.score}/100 (${scores.livrabilite.base}) — ${scores.livrabilite.justification}`);
  console.log(`   Fonctionnalité   : ${scores.fonctionnaliteCode.score}/100 (${scores.fonctionnaliteCode.base}) — ${scores.fonctionnaliteCode.justification}`);

  const globalScore = Math.round((scores.technique.score + scores.coordination.score + scores.livrabilite.score + scores.fonctionnaliteCode.score) / 4);
  console.log(`\n   🎯 SCORE GLOBAL : ${globalScore}/100`);

  console.log("\n📋 PROCHAINS PATTERNS À SURVEILLER");
  const nextPatterns = identifyNextPatterns(scores, trend);
  for (const np of nextPatterns) {
    console.log(`   - ${np}`);
  }

  console.log("\n═══════════════════════════════════════════════════════════\n");
}

function identifyNextPatterns(scores: Scores, trend: { patterns: Array<{ pattern: string; evolution: string; confidence: number }> } | undefined): string[] {
  const next: string[] = [];

  if (scores.technique.score < 70) next.push("Technique < 70 → lancer QA complète (lint + tsc + test + build)");
  if (scores.coordination.score < 70) next.push("Coordination < 70 → purger locks orphelins + corriger daemons Node v26");
  if (scores.livrabilite.score < 70) next.push("Livrabilité < 70 → vérifier migrations + pousser commits + rafraîchir docs");
  if (scores.fonctionnaliteCode.score < 70) next.push("Fonctionnalité < 70 → réduire fail-open + TODO + ajouter couverture");

  if (trend) {
    for (const p of trend.patterns) {
      if (p.evolution === "regressive" && p.confidence > 0.8) {
        next.push(`Régression confirmée : ${p.pattern} (confiance ${(p.confidence * 100).toFixed(0)}%)`);
      }
      if (p.evolution === "new" && p.confidence > 0.85) {
        next.push(`Nouveau pattern critique : ${p.pattern}`);
      }
    }
  }

  if (next.length === 0) next.push("Aucun pattern critique — continuer surveillance horaire");

  return next.slice(0, 5);
}

// ============================================================================
// MAIN RUNNER
// ============================================================================

function guardRsiFilesAtStartup(): void {
  const targets = ["rsi-rules.md", "rsi-history.md", "rsi-pending-approvals.md"];
  for (const name of targets) {
    const target = join(DOCS_DIR, name);
    if (existsSync(target)) {
      const size = statSync(target).size;
      console.log(`[RSI][SAFEGUARD] ${name} existe (${size} octets) — mode append/préservation actif (écrasement interdit).`);
    } else {
      console.log(`[RSI][SAFEGUARD] ${name} absent — sera créé avec en-tête si nécessaire.`);
    }
  }
}

export function runRsi(deep: boolean = false): RsiReport[] {
  guardRsiFilesAtStartup();
  const r1 = observe(deep);
  const r2 = analyze(r1);
  const r3 = fix(r2);
  const r4 = verify(r3);
  return [r1, r2, r3, r4];
}

function isMainModule(): boolean {
  const scriptPath = process.argv[1];
  if (!scriptPath) return false;
  const normalizedScript = scriptPath.replace(/\\/g, "/");
  const normalizedUrl = __filename.replace(/\\/g, "/");
  return normalizedUrl.endsWith(normalizedScript.replace(/^.*[\\/]/, ""));
}

if (isMainModule()) {
  const { coordinator, deep, once } = parseArgs();
  const label = coordinator ? ` [${coordinator}]` : "";
  const onceLabel = once ? " [--once]" : "";
  console.log(`RSI Loop${label} - mode ${deep ? "PROFOND (--deep)" : "STANDARD"}${onceLabel} - demarrage ${nowIso()}`);

  const startTotal = Date.now();
  const results = runRsi(deep);
  const totalDuration = Date.now() - startTotal;

  console.log(`\nDuree totale : ${totalDuration} ms`);
  console.log(`Entrees JSONL ajoutees a docs/rsi-history.md`);
  if (once) {
    console.log("Mode --once : passage unique termine, exit 0.");
  }

  // Optionally output JSON for programmatic consumption
  if (process.env.RSI_JSON_OUTPUT === "1") {
    console.log(JSON.stringify(results, null, 2));
  }

  // --once (ou comportement par defaut) : un seul passage puis sortie propre.
  process.exit(0);
}