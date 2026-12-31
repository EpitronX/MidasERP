import * as fs from 'fs';
import * as path from 'path';
import { withLock } from './coord-io';

const REGISTRY_FILE = path.join(process.cwd(), 'docs', 'phase1-coord-registry.md');
const HEARTBEATS_DIR = path.join(process.cwd(), 'docs');
const ARCHIVE_DIR = path.join(process.cwd(), 'locks-archive');
const TTL_MS = 15 * 60 * 1000; // 15 min (900000 ms)
const ARCHIVE_TTL_MS = 24 * 60 * 60 * 1000; // 24 h

interface HealthResult {
  timestamp: string;
  totalAgents: number;
  active: number;
  stale: number;
  purged: number;
  archived: number;
  synced: boolean;
  ok: boolean;
  mode: string;
  error?: string;
}

// IDs des agents toujours conservés (jamais archivés).
const PROTECTED_IDS = new Set(['coord1', 'coord-a1', 'coord-a2', 'coord-a3', 'coord-a4', 'coord-a5']);

/* ------------------------------------------------------------------ */
/* Utilitaires dates / mojibake                                         */
/* ------------------------------------------------------------------ */

function analyserDate(valeur: string): { base: string; suffixe: string } | null {
  const m = valeur.trim().match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2}(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  return { base: `${m[1]}T${m[2]}`, suffixe: m[3].trim() };
}

function forcerUTC(valeur: string): string {
  const d = analyserDate(valeur);
  if (!d) return valeur;
  let v = `${d.base}${d.suffixe ? ' ' + d.suffixe : ''}`.trim();
  if (!/[Z+-]/.test(v.slice(10))) v = `${v}Z`;
  // Normalise l'espace en T pour Date.parse.
  v = v.replace(' ', 'T');
  const ts = Date.parse(v);
  if (Number.isNaN(ts)) return valeur;
  return `${new Date(ts).toISOString().slice(0, 19)}Z`;
}

function horodatageMs(valeur: string): number | null {
  const d = analyserDate(valeur);
  if (!d) return null;
  let v = `${d.base}${d.suffixe}`.trim();
  if (!/[Z+-]/.test(v.slice(10))) v = `${v}Z`;
  v = v.replace(' ', 'T');
  const ts = Date.parse(v);
  return Number.isNaN(ts) ? null : ts;
}

function fixMojibake(s: string): string {
  return s
    .replace(/Ã©/g, 'é')
    .replace(/Ã¨/g, 'è')
    .replace(/Ã /g, 'à')
    .replace(/Ã¢/g, 'â')
    .replace(/Ã®/g, 'î')
    .replace(/Ã´/g, 'ô')
    .replace(/Ã¹/g, 'ù')
    .replace(/Ã»/g, 'û')
    .replace(/Ã§/g, 'ç')
    .replace(/Ãª/g, 'ê')
    .replace(/Ã«/g, 'ë')
    .replace(/Ã¯/g, 'ï')
    .replace(/Ã¶/g, 'ö')
    .replace(/Ã¼/g, 'ü')
    .replace(/â€"/g, '—')
    .replace(/â€œ/g, '"')
    .replace(/â€/g, "'")
    .replace(/Ã‰/g, 'É')
    .replace(/Ã‡/g, 'Ç');
}

/* ------------------------------------------------------------------ */
/* Parsing registre                                                     */
/* ------------------------------------------------------------------ */

function estLigneSeparee(ligne: string): boolean {
  const t = ligne.trim().replace(/\s/g, '');
  return /^\|[-:|]+\|$/.test(t);
}

function decouperLigneTable(ligne: string): string[] | null {
  const brut = ligne.trim();
  if (!brut.startsWith('|')) return null;
  const morceaux = brut.split('|');
  morceaux.shift();
  if (morceaux.length > 0 && morceaux[morceaux.length - 1].trim() === '') {
    morceaux.pop();
  }
  return morceaux.map((m) => m.trim());
}

function isDataLine(ligne: string): boolean {
  const t = ligne.trim();
  if (!t.startsWith('|')) return false;
  if (estLigneSeparee(t)) return false;
  const cells = decouperLigneTable(t);
  if (!cells || cells.length === 0) return false;
  if (cells[0].toLowerCase() === 'id') return false;
  return true;
}

function normaliserColonnes(brut: string[]): string[] {
  const COLS = 7;
  let cells = [...brut];
  if (cells.length > COLS) {
    const surplus = cells.length - COLS;
    const mission = cells.slice(3, 4 + surplus).join(' ; ');
    const reste = cells.slice(4 + surplus);
    cells = [cells[0], cells[1], cells[2], mission, ...reste];
  }
  while (cells.length < COLS) cells.push('–');
  cells[1] = forcerUTC(cells[1]);
  cells[6] = forcerUTC(cells[6]);
  return cells;
}

/* ------------------------------------------------------------------ */
/* Heartbeats                                                           */
/* ------------------------------------------------------------------ */

function findHeartbeat(id: string): string | null {
  try {
    const files = fs
      .readdirSync(HEARTBEATS_DIR)
      .filter((f) => f.startsWith(`heartbeat-${id}`) && f.endsWith('.md'));
    return files[0] || null;
  } catch {
    return null;
  }
}

function readHeartbeatTs(file: string): number | null {
  try {
    const content = fs.readFileSync(path.join(HEARTBEATS_DIR, file), 'utf-8');
    const regex = /\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/g;
    const matches = content.match(regex) || [];
    let max: number | null = null;
    for (const m of matches) {
      let v = m.replace(' ', 'T');
      if (!/[Z+-]/.test(v.slice(10))) v = `${v}Z`;
      const ts = Date.parse(v);
      if (!Number.isNaN(ts) && (max === null || ts > max)) max = ts;
    }
    return max;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Sync registre                                                        */
/* ------------------------------------------------------------------ */

function syncRegistryLines(lignes: string[], maintenant: number): string[] {
  const suppression = new Set<number>();
  const garder = new Map<number, string[]>();
  const meilleure = new Map<string, { index: number; score: number }>();

  for (let i = 0; i < lignes.length; i++) {
    const ligne = lignes[i];
    if (!isDataLine(ligne)) continue;
    const cells = decouperLigneTable(ligne);
    if (!cells || cells.length === 0) continue;
    const id = cells[0];
    if (!id) continue;
    const score = Math.max(horodatageMs(cells[6] ?? '') ?? 0, horodatageMs(cells[1] ?? '') ?? 0);
    const existante = meilleure.get(id);
    if (!existante) {
      meilleure.set(id, { index: i, score });
      garder.set(i, cells);
      continue;
    }
    if (score >= existante.score) {
      suppression.add(existante.index);
      garder.delete(existante.index);
      meilleure.set(id, { index: i, score });
      garder.set(i, cells);
    } else {
      suppression.add(i);
    }
  }

  // Purge des entrées ARCHIVÉ dont le dernier update a > 24 h.
  for (const [index, cells] of garder) {
    const id = (cells[0] ?? '').trim();
    const statut = (cells[2] ?? '').trim().toLowerCase();
    const isArchive = id.toLowerCase().startsWith('archiv') || statut.startsWith('archiv');
    if (!isArchive) continue;
    const ts = horodatageMs(cells[6] ?? '') ?? horodatageMs(cells[1] ?? '');
    if (ts !== null && maintenant - ts > ARCHIVE_TTL_MS) {
      suppression.add(index);
      garder.delete(index);
    }
  }

  const normalisees = new Map<number, string[]>();
  for (const [index, cells] of garder) {
    normalisees.set(index, normaliserColonnes(cells));
  }

  const sortie: string[] = [];
  for (let i = 0; i < lignes.length; i++) {
    if (suppression.has(i)) continue;
    const norm = normalisees.get(i);
    if (norm) sortie.push(`| ${norm.join(' | ')} |`);
    else sortie.push(lignes[i]);
  }
  return sortie;
}

/* ------------------------------------------------------------------ */
/* Main                                                                 */
/* ------------------------------------------------------------------ */

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const archiveStale = args.includes('--archive-stale') || args.includes('--purge-stale');
  const syncRegistry = args.includes('--sync-registry');

  const result: HealthResult = {
    timestamp: new Date().toISOString(),
    totalAgents: 0,
    active: 0,
    stale: 0,
    purged: 0,
    archived: 0,
    synced: false,
    ok: true,
    mode: archiveStale && syncRegistry ? 'archive+sync' : archiveStale ? 'archive-stale' : syncRegistry ? 'sync-registry' : 'read-only',
  };

  try {
    if (!fs.existsSync(REGISTRY_FILE)) {
      throw new Error('Registre absent: ' + REGISTRY_FILE);
    }

    const content = fs.readFileSync(REGISTRY_FILE, 'utf-8');
    const lines = content.split('\n');

    // IDs uniques du registre.
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const line of lines) {
      if (!isDataLine(line)) continue;
      const cells = decouperLigneTable(line);
      if (!cells || !cells[0]) continue;
      if (seen.has(cells[0])) continue;
      seen.add(cells[0]);
      ids.push(cells[0]);
    }

    const now = Date.now();
    const staleIds: string[] = [];

    for (const id of ids) {
      if (PROTECTED_IDS.has(id.toLowerCase())) continue;
      const hbFile = findHeartbeat(id);
      let estStale = false;
      if (!hbFile) {
        estStale = true;
      } else {
        const hbTs = readHeartbeatTs(hbFile);
        if (!hbTs || now - hbTs > TTL_MS) estStale = true;
      }
      if (estStale) staleIds.push(id);
    }

    const staleCount = staleIds.length;
    const activeCount = ids.length - staleCount;

    result.totalAgents = ids.length;
    result.active = activeCount;
    result.stale = staleCount;

    // --archive-stale : déplacement réel des entrées stale vers ARCHIVÉS.
    if (archiveStale && staleIds.length > 0) {
      // Archive des fichiers heartbeat.
      for (const id of staleIds) {
        const hbFile = findHeartbeat(id);
        if (hbFile) {
          try {
            await withLock(async () => {
              if (!fs.existsSync(ARCHIVE_DIR)) fs.mkdirSync(ARCHIVE_DIR, { recursive: true });
              const src = path.join(HEARTBEATS_DIR, hbFile);
              const dst = path.join(ARCHIVE_DIR, hbFile);
              if (fs.existsSync(src)) fs.renameSync(src, dst);
            });
            result.purged++;
          } catch {
            // On continue : l'entrée registre sera tout de même archivée.
            result.purged++;
          }
        } else {
          result.purged++;
        }
      }

      await withLock(async () => {
        if (!fs.existsSync(REGISTRY_FILE)) return;
        const c = fs.readFileSync(REGISTRY_FILE, 'utf-8');
        const ls = c.split('\n');
        const staleSet = new Set(staleIds);
        const ts = new Date().toISOString();
        const summary = `| ARCHIVÉS | ARCHIVÉ | PURGE_AUTO | — | ${ts} | ${staleIds.length} agents archivés |`;
        const out: string[] = [];
        let inserted = false;
        for (const line of ls) {
          if (isDataLine(line)) {
            const cells = decouperLigneTable(line);
            const id = cells ? cells[0] : '';
            if (id && staleSet.has(id)) {
              if (!inserted) {
                out.push(summary);
                inserted = true;
              }
              continue;
            }
          }
          out.push(line);
        }
        if (staleIds.length > 0 && !inserted) out.push(summary);
        fs.writeFileSync(REGISTRY_FILE, out.join('\n'), 'utf-8');
      });

      result.archived = staleIds.length;
    }

    // --sync-registry : purge ARCHIVÉ > 24 h + normalisation.
    if (syncRegistry) {
      await withLock(async () => {
        if (!fs.existsSync(REGISTRY_FILE)) return;
        let c = fs.readFileSync(REGISTRY_FILE, 'utf-8');
        c = fixMojibake(c);
        const ls = c.split('\n');
        const synced = syncRegistryLines(ls, Date.now());
        fs.writeFileSync(REGISTRY_FILE, synced.join('\n'), 'utf-8');
      });
      result.synced = true;
    }

    // Mode lecture seule : aucune écriture.
    console.log(JSON.stringify(result));
    return 0;
  } catch (e) {
    result.ok = false;
    result.error = String(e);
    console.log(JSON.stringify(result));
    return 1;
  }
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
