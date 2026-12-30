import * as fs from 'fs';
import * as path from 'path';
import { withLock } from './coord-io';

const REGISTRY_FILE = path.join(process.cwd(), 'docs', 'phase1-coord-registry.md');
const HEARTBEATS_DIR = path.join(process.cwd(), 'docs');
const ARCHIVE_DIR = path.join(process.cwd(), 'locks-archive');
const TTL_MS = 15 * 60 * 1000; // 15 min

interface HealthResult {
  timestamp: string;
  totalAgents: number;
  active: number;
  stale: number;
  purged: number;
}

function parseRegistry(): Map<string, { ts: number; line: string }> {
  const agents = new Map<string, { ts: number; line: string }>();
  try {
    const content = fs.readFileSync(REGISTRY_FILE, 'utf-8');
    const lines = content.split('\n').filter(l => l.startsWith('|') && l.includes('coord-'));
    for (const line of lines) {
      const cols = line.split('|').map(s => s.trim()).filter(Boolean);
      if (cols.length >= 2) {
        const id = cols[0];
        const ts = Date.parse(cols[1]);
        if (!isNaN(ts)) agents.set(id, { ts, line });
      }
    }
  } catch {
    // Registre absent : on considère qu'aucun agent n'est enregistré.
  }
  return agents;
}

function findHeartbeat(id: string): string | null {
  try {
    const files = fs
      .readdirSync(HEARTBEATS_DIR)
      .filter(f => f.startsWith(`heartbeat-${id}`) && f.endsWith('.md'));
    return files[0] || null;
  } catch {
    return null;
  }
}

function readHeartbeatTs(file: string): number | null {
  try {
    const content = fs.readFileSync(path.join(HEARTBEATS_DIR, file), 'utf-8');
    // Cherche horodatage ISO dans le fichier
    const match = content.match(/(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})/);
    return match ? Date.parse(match[1]) : null;
  } catch {
    return null;
  }
}

async function main() {
  console.log('🏥 COORD HEALTH CHECK — ' + new Date().toISOString());

  const agents = parseRegistry();
  console.log(`📊 ${agents.size} agents dans le registre`);

  let stale = 0;
  let purged = 0;
  const now = Date.now();

  for (const [id] of agents) {
    const hbFile = findHeartbeat(id);
    if (!hbFile) {
      console.log(`  ⚠️ ${id}: aucun heartbeat`);
      stale++;
      continue;
    }
    const hbTs = readHeartbeatTs(hbFile);
    if (!hbTs || now - hbTs > TTL_MS) {
      console.log(`  🟠 ${id}: heartbeat stale (>15min) — ${hbFile}`);
      stale++;
      // Purge : archive heartbeat sous verrou (mutation fichier partagé)
      try {
        await withLock(async () => {
          if (!fs.existsSync(ARCHIVE_DIR)) fs.mkdirSync(ARCHIVE_DIR, { recursive: true });
          fs.renameSync(path.join(HEARTBEATS_DIR, hbFile), path.join(ARCHIVE_DIR, hbFile));
        });
        purged++;
        console.log(`    🗑️ Archiver heartbeat: ${hbFile}`);
      } catch (e) {
        console.log(`    ❌ Échec archive: ${e}`);
      }
    }
  }

  const result: HealthResult = {
    timestamp: new Date().toISOString(),
    totalAgents: agents.size,
    active: agents.size - stale,
    stale,
    purged
  };

  console.log(`\n📊 Active: ${result.active}, Stale: ${result.stale}, Purged: ${result.purged}`);

  // TODO: Mettre à jour registry (marquer stale) si besoin
}

main().catch(console.error);
