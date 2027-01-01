#!/usr/bin/env node

/**
 * Drill de restauration backup — Automatisation cross-platform (ESM)
 *
 * Usage:
 *   node scripts/drill-restauration.mjs --host <host> --user <user> --db <db> --output-dir <dir>
 *   node scripts/drill-restauration.mjs --help
 *
 * Modes:
 *   - Docker dispo (défaut) : container Postgres jetable (--rm)
 *   - Docker indisponible : mode manuel documenté (sortie code 2 + instructions)
 *
 * Sorties:
 *   - Logs structurés (stdout + fichier JSONL)
 *   - Journal drill JSON + Markdown (tableau §3 du runbook)
 *   - Exit codes: 0=OK, 1=échec, 2=timeout >20min, 3=Docker indisponible (mode manuel)
 *
 * Référence: docs/runbooks/backup-restore-test.md
 */

import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(__dirname, '..');
const IS_WINDOWS = process.platform === 'win32';

// ─── Configuration ──────────────────────────────────────────────────────────
const TARGET_DURATION_MS = 20 * 60 * 1000; // 20 min cible
const CRITICAL_TABLES = [
  '__drizzle_migrations',
  'clients',
  'utilisateurs',
  'evenements',
  'billets',
  'paiements',
  'paliers_tarifs',
  'cles_api'
];
const PG_VERSION = '16';
const CONTAINER_IMAGE = `postgres:${PG_VERSION}`;

// ─── Helpers ────────────────────────────────────────────────────────────────

function nowIso() { return new Date().toISOString(); }
function nowEpoch() { return Date.now(); }
function genId() { return randomBytes(6).toString('hex'); }

function log(level, msg, meta = {}) {
  const entry = { ts: nowIso(), level, msg, ...meta };
  console.log(JSON.stringify(entry));
  return entry;
}

function logHuman(msg) { console.log(msg); }

async function runCmd(cmd, args, options = {}) {
  const { cwd = ROOT_DIR, env = { ...process.env }, timeout = 0, shell = IS_WINDOWS } = options;
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], shell });
    let stdout = '', stderr = '';
    child.stdout.on('data', d => stdout += d.toString());
    child.stderr.on('data', d => stderr += d.toString());
    let killed = false;
    if (timeout) {
      setTimeout(() => { killed = true; child.kill('SIGTERM'); }, timeout);
    }
    child.on('close', code => {
      if (killed) return reject(new Error(`TIMEOUT after ${timeout}ms`));
      resolve({ code, stdout, stderr });
    });
    child.on('error', err => { if (!killed) reject(err); });
  });
}

function runSync(cmd, args, options = {}) {
  return spawnSync(cmd, args, { cwd: ROOT_DIR, encoding: 'utf8', shell: IS_WINDOWS, ...options });
}

function hasDocker() {
  try {
    const r = runSync('docker', ['version', '--format', '{{.Server.Version}}']);
    return r.status === 0 && r.stdout.trim().length > 0;
  } catch { return false; }
}

function parseDbUrl(url) {
  // postgresql://user:pass@host:port/db?params
  const m = url.match(/^postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/([^?]+)/);
  if (!m) return null;
  return { user: m[1], password: m[2], host: m[3], port: parseInt(m[4], 10), database: m[5] };
}

// ─── Argument parsing ───────────────────────────────────────────────────────

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: {
    host: { type: 'string', short: 'h' },
    user: { type: 'string', short: 'u' },
    db: { type: 'string', short: 'd' },
    'output-dir': { type: 'string', short: 'o' },
    password: { type: 'string', short: 'p' },
    port: { type: 'string', short: 'P' },
    'docker-image': { type: 'string' },
    'no-docker': { type: 'boolean' },
    help: { type: 'boolean' },
  },
  strict: true,
  allowPositionals: true,
});

if (values.help) {
  console.log(`
Usage: node scripts/drill-restauration.mjs [options]

Options:
  -h, --host <host>           Host PostgreSQL source (requis si pas DATABASE_URL)
  -u, --user <user>           Utilisateur lecture source (requis si pas DATABASE_URL)
  -d, --db <database>         Base source (requis si pas DATABASE_URL)
  -p, --password <pwd>        Mot de passe (ou PGPASSWORD env)
  -P, --port <port>           Port (défaut: 5432)
  -o, --output-dir <dir>      Dossier sortie (défaut: /tmp/drill-restore-<timestamp>)
      --docker-image <img>    Image Postgres (défaut: postgres:16)
      --no-docker             Forcer mode manuel (sortie code 3 + instructions)
  --help                      Aide

Variables d'env alternatives: DATABASE_URL, PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE
Exit codes: 0=OK, 1=échec, 2=timeout >20min, 3=Docker indisponible (mode manuel)
`);
  process.exit(0);
}

// ─── Résolution paramètres DB ──────────────────────────────────────────────

let dbConfig = {};
const dbUrl = process.env.DATABASE_URL;
if (dbUrl) {
  const parsed = parseDbUrl(dbUrl);
  if (parsed) dbConfig = parsed;
}

// Override par args
if (values.host) dbConfig.host = values.host;
if (values.user) dbConfig.user = values.user;
if (values.db) dbConfig.database = values.db;
if (values.password) dbConfig.password = values.password;
if (values.port) dbConfig.port = parseInt(values.port, 10);

const required = ['host', 'user', 'database', 'password', 'port'];
const missing = required.filter(k => !dbConfig[k]);
if (missing.length > 0) {
  log('error', 'Paramètres DB manquants', { missing, hint: 'Fournir DATABASE_URL ou --host/--user/--db/--password/--port' });
  process.exit(1);
}

dbConfig.port = dbConfig.port || 5432;

// ─── Préparation dossier de travail ────────────────────────────────────────

const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const workDir = values['output-dir'] ? resolve(values['output-dir']) : join('/tmp', `drill-restore-${timestamp}`);
mkdirSync(workDir, { recursive: true });
const dumpFile = join(workDir, 'backup.dump');
const logFile = join(workDir, 'drill.log.jsonl');
const journalJsonFile = join(workDir, 'drill-journal.json');
const journalMdFile = join(workDir, 'drill-journal.md');

function appendLog(entry) {
  appendFileSync(logFile, JSON.stringify(entry) + '\n');
}

// ─── Journal drill (structure pour JSON + Markdown) ─────────────────────────

const journal = {
  meta: {
    startedAt: nowIso(),
    version: '1.0',
    workDir,
    dbHost: dbConfig.host,
    dbName: dbConfig.database,
    dockerImage: values['docker-image'] || CONTAINER_IMAGE,
    mode: 'docker',
  },
  steps: {},
  counts: {},
  checks: { fkInvalid: [], indexInvalid: [], checksums: {} },
  verdict: null,
  durationMs: null,
  durationHuman: null,
};

function journalStep(name, data) {
  journal.steps[name] = { ...data, ts: nowIso() };
  appendLog({ type: 'step', step: name, ...data });
}

function journalCheck(name, data) {
  journal.checks[name] = { ...data, ts: nowIso() };
  appendLog({ type: 'check', check: name, ...data });
}

// ─── Début drill ────────────────────────────────────────────────────────────

const DRILL_START = nowEpoch();
logHuman(`🚀 DRILL RESTAURATION — ${timestamp}`);
logHuman(`📁 Work dir: ${workDir}`);
logHuman(`🎯 Cible: ${dbConfig.host}:${dbConfig.port}/${dbConfig.database}`);
appendLog({ type: 'start', ...journal.meta });

// ─── Vérification Docker ────────────────────────────────────────────────────

const useDocker = !values['no-docker'] && hasDocker();
if (!useDocker) {
  journal.meta.mode = 'manual';
  logHuman('⚠️  Docker non disponible — Mode manuel documenté');
  log('warn', 'Docker indisponible', { mode: 'manual' });

  // Écrire journal + instructions manuelles
  journal.verdict = 'MANUAL_MODE';
  journal.durationMs = nowEpoch() - DRILL_START;
  journal.durationHuman = `${Math.round(journal.durationMs / 1000)}s`;
  writeFileSync(journalJsonFile, JSON.stringify(journal, null, 2));

  const manualMd = `# Drill restauration — Mode manuel (Docker indisponible)

**Date** : ${nowIso()}
**Source** : ${dbConfig.host}:${dbConfig.port}/${dbConfig.database}
**Work dir** : ${workDir}

## Instructions manuelles

### 1. Dump (pg_dump -Fc)
\`\`\`bash
export PGHOST=${dbConfig.host}
export PGPORT=${dbConfig.port}
export PGUSER=${dbConfig.user}
export PGPASSWORD=${dbConfig.password}
export PGDATABASE=${dbConfig.database}

pg_dump -Fc -f ${dumpFile} --no-owner --no-privileges
pg_restore --list ${dumpFile} | head -30
\`\`\`

### 2. Serveur Postgres local temporaire
\`\`\`bash
# Option A: Docker (si dispo plus tard)
docker run -d --rm --name drill-pg -e POSTGRES_PASSWORD=drill -p 5433:5432 postgres:16

# Option B: Installation locale
# sudo apt install postgresql-16  # ou brew install postgresql@16
# initdb -D /tmp/drill-pgdata
# postgres -D /tmp/drill-pgdata -p 5433 &
\`\`\`

### 3. Restauration (pg_restore -j 4)
\`\`\`bash
export PGPASSWORD=drill  # ou le mdp du serveur local
pg_restore -h localhost -p 5433 -U postgres -d postgres -j 4 --clean --if-exists --no-owner --no-privileges ${dumpFile}
\`\`\`

### 4. Vérifications
\`\`\`bash
psql -h localhost -p 5433 -U postgres -d postgres -c "
SELECT 'drizzle_migrations', count(*) FROM __drizzle_migrations
UNION ALL SELECT 'clients', count(*) FROM clients
UNION ALL SELECT 'utilisateurs', count(*) FROM utilisateurs
UNION ALL SELECT 'evenements', count(*) FROM evenements
UNION ALL SELECT 'billets', count(*) FROM billets
UNION ALL SELECT 'paiements', count(*) FROM paiements
UNION ALL SELECT 'paliers_tarifs', count(*) FROM paliers_tarifs
UNION ALL SELECT 'cles_api', count(*) FROM cles_api;
"

# FK invalides
psql -h localhost -p 5433 -U postgres -d postgres -c "
SELECT conname, conrelid::regclass, confrelid::regclass
FROM pg_constraint WHERE contype='f' AND convalidated=false;
"

# Index invalides
psql -h localhost -p 5433 -U postgres -d postgres -c "
SELECT indexrelid::regclass, indisvalid FROM pg_index WHERE NOT indisvalid;
"
\`\`\`

### 5. Consigner résultats dans le tableau du runbook
| Date | Exécutant | Durée | Résultat | Commentaires |
|---|---|---|---|---|
| $(date +%F) | | | | Mode manuel — Docker indisponible |

---

*Généré par \`scripts/drill-restauration.mjs\` — Mode manuel forcé*
`;
  writeFileSync(journalMdFile, manualMd);
  logHuman(`📝 Journal manuel écrit: ${journalMdFile}`);
  logHuman(`📝 JSON journal: ${journalJsonFile}`);
  process.exit(3);
}

// ─── ÉTAPE 1: pg_dump ──────────────────────────────────────────────────────

logHuman('\n📦 ÉTAPE 1/5 — pg_dump (format custom)');
const dumpStart = nowEpoch();

const dumpEnv = {
  ...process.env,
  PGHOST: dbConfig.host,
  PGPORT: String(dbConfig.port),
  PGUSER: dbConfig.user,
  PGPASSWORD: dbConfig.password,
  PGDATABASE: dbConfig.database,
};

try {
  const r = await runCmd('pg_dump', [
    '-h', dbConfig.host,
    '-p', String(dbConfig.port),
    '-U', dbConfig.user,
    '-d', dbConfig.database,
    '-Fc', '-f', dumpFile,
    '--no-owner', '--no-privileges'
  ], { env: dumpEnv, timeout: 10 * 60 * 1000 });

  if (r.code !== 0) throw new Error(`pg_dump failed (code ${r.code}): ${r.stderr}`);

  const dumpSize = (await import('node:fs')).statSync(dumpFile).size;
  const dumpDuration = nowEpoch() - dumpStart;
  logHuman(`  ✓ Dump OK (${Math.round(dumpSize/1024/1024)} MB, ${Math.round(dumpDuration/1000)}s)`);
  journalStep('dump', { success: true, sizeBytes: dumpSize, durationMs: dumpDuration, file: dumpFile });
} catch (e) {
  log('error', 'pg_dump échoué', { error: e.message });
  journalStep('dump', { success: false, error: e.message, durationMs: nowEpoch() - dumpStart });
  finalizeAndExit(1);
}

// ─── ÉTAPE 2: Container Postgres jetable ────────────────────────────────────

logHuman('\n🐳 ÉTAPE 2/5 — Container Postgres jetable');
const containerStart = nowEpoch();
const testPassword = `drill-${genId()}`;
const containerName = `drill-pg-${genId()}`;

try {
  const create = await runCmd('docker', [
    'run', '-d', '--rm',
    '--name', containerName,
    '-e', `POSTGRES_PASSWORD=${testPassword}`,
    '-e', 'POSTGRES_USER=postgres',
    '-e', 'POSTGRES_DB=postgres',
    '-p', '0:5432',
    values['docker-image'] || CONTAINER_IMAGE
  ]);

  if (create.code !== 0) throw new Error(`docker run failed: ${create.stderr}`);
  const cid = create.stdout.trim();
  logHuman(`  ✓ Container créé: ${cid}`);

  // Attendre readiness
  let hostPort = null;
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const ready = await runCmd('docker', ['exec', cid, 'pg_isready', '-U', 'postgres']);
    if (ready.code === 0) {
      const portOut = await runCmd('docker', ['port', cid, '5432/tcp']);
      hostPort = portOut.stdout.trim().split(':').pop();
      break;
    }
  }
  if (!hostPort) throw new Error('Postgres non prêt après 30s');

  const containerDuration = nowEpoch() - containerStart;
  logHuman(`  ✓ Prêt sur localhost:${hostPort} (${Math.round(containerDuration/1000)}s)`);
  journalStep('container', { success: true, containerId: cid, hostPort, durationMs: containerDuration, password: testPassword });

  // ─── ÉTAPE 3: pg_restore ──────────────────────────────────────────────────

  logHuman('\n🔄 ÉTAPE 3/5 — pg_restore parallèle (-j 4)');
  const restoreStart = nowEpoch();
  const restoreEnv = { ...process.env, PGPASSWORD: testPassword };

  const restore = await runCmd('pg_restore', [
    '-h', 'localhost',
    '-p', hostPort,
    '-U', 'postgres',
    '-d', 'postgres',
    '-j', '4',
    '--clean', '--if-exists',
    '--no-owner', '--no-privileges',
    dumpFile
  ], { env: restoreEnv, timeout: 15 * 60 * 1000 });

  const restoreDuration = nowEpoch() - restoreStart;
  const restoreSuccess = restore.code === 0;
  logHuman(`  ${restoreSuccess ? '✓' : '✗'} pg_restore ${restoreSuccess ? 'OK' : 'ÉCHEC'} (code ${restore.code}, ${Math.round(restoreDuration/1000)}s)`);
  if (!restoreSuccess) logHuman(`    stderr: ${restore.stderr.slice(0, 500)}`);

  journalStep('restore', {
    success: restoreSuccess,
    code: restore.code,
    durationMs: restoreDuration,
    stderrTail: restore.stderr.slice(-1000)
  });

  if (!restoreSuccess) {
    await cleanupContainer(cid);
    finalizeAndExit(1);
  }

  // ─── ÉTAPE 4: Vérifications ────────────────────────────────────────────────

  logHuman('\n🔍 ÉTAPE 4/5 — Vérifications intégrité');
  const checkEnv = { ...process.env, PGPASSWORD: testPassword };

  // 4a. Counts tables critiques
  const countSql = CRITICAL_TABLES.map(t =>
    `SELECT '${t}' AS table, count(*) FROM ${t}`
  ).join(' UNION ALL ');

  const counts = await runCmd('docker', ['exec', '-e', `PGPASSWORD=${testPassword}`, cid,
    'psql', '-U', 'postgres', '-d', 'postgres', '-t', '-c', countSql
  ], { env: checkEnv });

  const countsParsed = {};
  if (counts.code === 0) {
    counts.stdout.trim().split('\n').forEach(line => {
      const [table, count] = line.split('|').map(s => s.trim());
      if (table && count) countsParsed[table] = parseInt(count, 10);
    });
  }
  journal.counts = countsParsed;
  logHuman(`  Comptes: ${JSON.stringify(countsParsed)}`);
  journalCheck('counts', { success: counts.code === 0, data: countsParsed });

  // 4b. FK invalides
  const fkSql = `
    SELECT conname, conrelid::regclass, confrelid::regclass
    FROM pg_constraint WHERE contype='f' AND convalidated=false;
  `;
  const fk = await runCmd('docker', ['exec', '-e', `PGPASSWORD=${testPassword}`, cid,
    'psql', '-U', 'postgres', '-d', 'postgres', '-t', '-c', fkSql
  ], { env: checkEnv });

  const fkInvalid = fk.code === 0 ? fk.stdout.trim().split('\n').filter(l => l.trim()).length : -1;
  journal.checks.fkInvalid = fkInvalid >= 0 ? fkInvalid : 'error';
  logHuman(`  FK invalides: ${fkInvalid >= 0 ? fkInvalid : 'erreur requête'}`);
  journalCheck('fk', { success: fk.code === 0, invalidCount: fkInvalid, raw: fk.stdout.trim() });

  // 4c. Index invalides
  const idxSql = `
    SELECT indexrelid::regclass, indisvalid FROM pg_index WHERE NOT indisvalid;
  `;
  const idx = await runCmd('docker', ['exec', '-e', `PGPASSWORD=${testPassword}`, cid,
    'psql', '-U', 'postgres', '-d', 'postgres', '-t', '-c', idxSql
  ], { env: checkEnv });

  const idxInvalid = idx.code === 0 ? idx.stdout.trim().split('\n').filter(l => l.trim()).length : -1;
  journal.checks.indexInvalid = idxInvalid >= 0 ? idxInvalid : 'error';
  logHuman(`  Index invalides: ${idxInvalid >= 0 ? idxInvalid : 'erreur requête'}`);
  journalCheck('indexes', { success: idx.code === 0, invalidCount: idxInvalid, raw: idx.stdout.trim() });

  // 4d. Checksums (échantillon 3 tables)
  const sampleTables = ['clients', 'evenements', 'billets'];
  const checksumSql = sampleTables.map(t =>
    `SELECT '${t}', md5(count(*)::text || max(id)::text) FROM ${t}`
  ).join(' UNION ALL ');

  const cs = await runCmd('docker', ['exec', '-e', `PGPASSWORD=${testPassword}`, cid,
    'psql', '-U', 'postgres', '-d', 'postgres', '-t', '-c', checksumSql
  ], { env: checkEnv });

  const checksums = {};
  if (cs.code === 0) {
    cs.stdout.trim().split('\n').forEach(line => {
      const [table, hash] = line.split('|').map(s => s.trim());
      if (table && hash) checksums[table] = hash;
    });
  }
  journal.checks.checksums = checksums;
  logHuman(`  Checksums: ${JSON.stringify(checksums)}`);
  journalCheck('checksums', { success: cs.code === 0, data: checksums });

  // ─── ÉTAPE 5: Verdict & chrono ────────────────────────────────────────────

  logHuman('\n⏱️  ÉTAPE 5/5 — Chronométrage & verdict');
  const totalDuration = nowEpoch() - DRILL_START;
  const totalMin = Math.floor(totalDuration / 60000);
  const totalSec = Math.round((totalDuration % 60000) / 1000);

  const restoreOk = restoreSuccess;
  const fkOk = fkInvalid === 0;
  const idxOk = idxInvalid === 0;
  const underTarget = totalDuration <= TARGET_DURATION_MS;

  let verdict = 'KO';
  if (restoreOk && fkOk && idxOk) {
    verdict = underTarget ? 'OK' : 'OK_LENT';
  }

  journal.verdict = verdict;
  journal.durationMs = totalDuration;
  journal.durationHuman = `${totalMin}min ${totalSec}s`;

  logHuman(`\n========================================`);
  logHuman(`DRILL RESTAURATION — RÉSUMÉ`);
  logHuman(`========================================`);
  logHuman(`Date           : ${nowIso()}`);
  logHuman(`Durée totale   : ${journal.durationHuman}`);
  logHuman(`pg_restore     : ${restoreOk ? 'OK' : 'ÉCHEC'} (code ${restore.code})`);
  logHuman(`Tables critiques:`);
  Object.entries(countsParsed).forEach(([t, c]) => logHuman(`  ${t}: ${c}`));
  logHuman(`FK invalides   : ${fkInvalid}`);
  logHuman(`Index invalides: ${idxInvalid}`);
  logHuman(`Checksums      : ${JSON.stringify(checksums)}`);
  logHuman(`Cible <20 min  : ${underTarget ? '✅ ATTEINTE' : '⚠️  DÉPASSÉE'}`);
  logHuman(`VERDICT        : ${verdict}`);

  // ─── Nettoyage container ──────────────────────────────────────────────────

  await cleanupContainer(cid);

  // ─── Finalisation journal ────────────────────────────────────────────────

  finalizeAndExit(verdict === 'OK' ? 0 : verdict === 'OK_LENT' ? 0 : verdict === 'KO' ? 1 : 2);

} catch (e) {
  log('error', 'Erreur pendant le drill', { error: e.message, stack: e.stack });
  journalStep('error', { error: e.message });
  try { await cleanupContainer(containerName); } catch { /* ignore - cleanup best effort */ }
  finalizeAndExit(1);
}

// ─── Fonctions utilitaires ──────────────────────────────────────────────────

async function cleanupContainer(cid) {
  if (!cid) return;
  try {
    await runCmd('docker', ['stop', cid], { timeout: 10000 });
    logHuman(`  🧹 Container ${cid} arrêté (--rm = suppression auto)`);
  } catch { /* ignore */ }
}

function finalizeAndExit(code) {
  journal.meta.endedAt = nowIso();
  writeFileSync(journalJsonFile, JSON.stringify(journal, null, 2));

  // Générer Markdown journal (tableau runbook §3)
  const md = generateJournalMarkdown();
  writeFileSync(journalMdFile, md);

  logHuman(`\n📝 Journal JSON: ${journalJsonFile}`);
  logHuman(`📝 Journal MD:   ${journalMdFile}`);
  logHuman(`📝 Logs JSONL:   ${logFile}`);

  // Mapping verdict → exit code
  const exitMap = { OK: 0, OK_LENT: 0, KO: 1, MANUAL_MODE: 3 };
  const finalCode = exitMap[journal.verdict] ?? code;
  process.exit(finalCode);
}

function generateJournalMarkdown() {
  const { meta, steps, counts, checks, verdict, durationHuman } = journal;
  const date = new Date(meta.startedAt).toISOString().slice(0, 10);
  const executor = process.env.USER || process.env.USERNAME || 'auto';
  const verdictLabel = { OK: '✅ OK', OK_LENT: '⚠️ OK_LENT', KO: '❌ KO', MANUAL_MODE: '📋 MANUEL' }[verdict] || verdict;

  let md = `# Journal Drill Restauration — ${date}

**Source** : ${meta.dbHost}/${meta.dbName}
**Mode** : ${meta.mode}
**Docker image** : ${meta.dockerImage}
**Work dir** : ${meta.workDir}
**Exécutant** : ${executor}
**Durée** : ${durationHuman}
**Verdict** : ${verdictLabel}

---

## Étapes

`;

  for (const [name, data] of Object.entries(steps)) {
    const icon = data.success ? '✅' : '❌';
    const dur = data.durationMs ? ` (${Math.round(data.durationMs/1000)}s)` : '';
    md += `### ${icon} ${name}${dur}\n\n`;
    md += '```json\n' + JSON.stringify(data, null, 2) + '\n```\n\n';
  }

  md += `## Comptes tables critiques\n\n`;
  md += '| Table | Count |\n|---|---|\n';
  for (const [t, c] of Object.entries(counts)) {
    md += `| ${t} | ${c} |\n`;
  }

  md += `\n## Vérifications\n\n`;
  md += `| Check | Résultat |\n|---|---|\n`;
  md += `| FK invalides | ${checks.fkInvalid} |\n`;
  md += `| Index invalides | ${checks.indexInvalid} |\n`;
  md += `| Checksums | ${JSON.stringify(checks.checksums)} |\n`;

  md += `\n---\n\n`;
  md += `## Entrée pour le tableau du runbook (docs/runbooks/backup-restore-test.md §3)\n\n`;
  md += `| Date | Exécutant | Durée | Résultat | Commentaires |\n`;
  md += `|---|---|---|---|---|\n`;
  md += `| ${date} | ${executor} | ${durationHuman} | ${verdictLabel} | ${verdict === 'OK_LENT' ? 'Cible 20 min dépassée' : verdict === 'KO' ? 'Échec restauration ou vérifs' : 'OK'} |\n`;

  md += `\n---\n*Généré par \`scripts/drill-restauration.mjs\` le ${nowIso()}*\n`;
  return md;
}