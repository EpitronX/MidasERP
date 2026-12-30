/**
 * Observabilité temps réel de la coordination : génère `docs/coord-status.md`
 * (RAM libre, slots cible/actifs, locks, tâches A_FAIRE, ACK manquants).
 *
 * - RAM via `wmic OS get FreePhysicalMemory /Value` (Windows) ;
 * - compteurs lus dans les fichiers de coordination (`phase1-coord-registry.md`,
 *   `lock-*.md`, `coord-tasks.md`, `phase1-coord-log.md`) — absents = 0, jamais d'erreur ;
 * - écriture atomique sous verrou via `withLock` (`scripts/coord-io.ts`).
 *
 * Conventions alignées sur `scripts/coord-doctor.ts` (chemins projet,
 * commentaires en français, dégradation silencieuse si un fichier manque).
 */
import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'node:child_process';
import { withLock } from './coord-io';

const LOG_FILE = path.join(process.cwd(), 'docs', 'phase1-coord-log.md');
const REGISTRY_FILE = path.join(process.cwd(), 'docs', 'phase1-coord-registry.md');
const LOCKS_DIR = path.join(process.cwd(), 'docs');
const TASKS_FILE = path.join(process.cwd(), 'docs', 'coord-tasks.md');
const STATUS_FILE = path.join(process.cwd(), 'docs', 'coord-status.md');

interface Status {
  timestamp: string;
  ramMB: number;
  slotsTarget: number;
  slotsActive: number;
  locksActive: number;
  locksOrphaned: number;
  aFaIreFree: number;
  ackMissing: number;
  qaRunning: boolean;
  lastUpdate: string;
}

async function getRAM(): Promise<number> {
  // Windows : wmic OS get FreePhysicalMemory /Value (ko → MB)
  try {
    const out = execSync('wmic OS get FreePhysicalMemory /Value', { encoding: 'utf-8' });
    const match = out.match(/FreePhysicalMemory=(\d+)/);
    if (match) return Math.round(parseInt(match[1], 10) / 1024);
  } catch {
    // wmic absent (non-Windows) : on laisse 0, getRAMSlots se replie sur 1 slot.
  }
  return 0;
}

async function countSlotsActive(): Promise<number> {
  try {
    const content = fs.readFileSync(REGISTRY_FILE, 'utf-8');
    const lines = content.split('\n').filter((l) => l.startsWith('|') && l.includes('actif'));
    return lines.length;
  } catch {
    return 0;
  }
}

async function countLocks(): Promise<{ active: number; orphaned: number }> {
  let files: string[] = [];
  try {
    files = fs.readdirSync(LOCKS_DIR).filter((f) => f.startsWith('lock-') && f.endsWith('.md'));
  } catch {
    return { active: 0, orphaned: 0 };
  }
  let active = 0;
  let orphaned = 0;
  for (const f of files) {
    let content = '';
    try {
      content = fs.readFileSync(path.join(LOCKS_DIR, f), 'utf-8');
    } catch {
      continue;
    }
    if (content.includes('statut=locké') || content.includes('locké')) active++;
    else if (content.includes('libéré') || content.includes('disponible')) orphaned++;
  }
  return { active, orphaned };
}

async function countAFAIRE(): Promise<number> {
  try {
    const content = fs.readFileSync(TASKS_FILE, 'utf-8');
    const lines = content.split('\n').filter((l) => l.includes('A_FAIRE'));
    return lines.length;
  } catch {
    return 0;
  }
}

async function countACKMissing(): Promise<number> {
  try {
    const content = fs.readFileSync(LOG_FILE, 'utf-8');
    const connects = content.split('\n').filter((l) => l.includes('| CONNECT |')).length;
    const acks = content.split('\n').filter((l) => l.includes('| ACK COORD1 |')).length;
    return Math.max(0, connects - acks);
  } catch {
    return 0;
  }
}

function getRAMSlots(ramMB: number): number {
  if (ramMB > 2500) return 10;
  if (ramMB >= 1300) return 6;
  return 1;
}

async function generateStatus(): Promise<Status> {
  const ramMB = await getRAM();
  const slotsTarget = getRAMSlots(ramMB);
  const slotsActive = await countSlotsActive();
  const { active: locksActive, orphaned: locksOrphaned } = await countLocks();
  const aFaIreFree = await countAFAIRE();
  const ackMissing = await countACKMissing();
  return {
    timestamp: new Date().toISOString(),
    ramMB,
    slotsTarget,
    slotsActive,
    locksActive,
    locksOrphaned,
    aFaIreFree,
    ackMissing,
    qaRunning: false, // TODO: détecter si QA en cours
    lastUpdate: new Date().toISOString(),
  };
}

function renderMD(s: Status): string {
  return `# Statut coordination — ${s.timestamp}

| Métrique | Valeur |
|---|---|
| RAM libre | ${s.ramMB} MB |
| Slots cible (RAM) | ${s.slotsTarget} |
| Slots actifs | ${s.slotsActive} / ${s.slotsTarget} |
| Locks actifs | ${s.locksActive} |
| Locks orphelins | ${s.locksOrphaned} |
| Tâches A_FAIRE libres | ${s.aFaIreFree} |
| ACK manquants | ${s.ackMissing} |
| QA en cours | ${s.qaRunning ? 'OUI' : 'NON'} |
| Dernière MAJ | ${s.lastUpdate} |

> Généré automatiquement par \`scripts/coord-status.ts\`
`;
}

/**
 * Sections manuelles à préserver d'une régénération à l'autre :
 * le bloc polling (écrit par `scripts/coord-polling.ts`) et les sections RSI
 * (écrites par les coordinateurs - cf. `coord-protocol.md` §9.6 : l'écriture
 * complète du fichier ne doit jamais écraser une section RSI).
 * @returns textes conservés, déjà séparés, ou chaîne vide si aucun fichier.
 */
function preserverSections(): string {
  try {
    const existant = fs.readFileSync(STATUS_FILE, 'utf-8');
    const morceaux: string[] = [];
    const polling = existant.match(/<!-- polling:debut -->[\s\S]*?<!-- polling:fin -->/);
    if (polling) morceaux.push(polling[0].trimEnd());
    const debutRsi = existant.search(/^## RSI/m);
    if (debutRsi !== -1) {
      const debutPolling = existant.indexOf('<!-- polling:debut -->');
      const finRsi = debutPolling > debutRsi ? debutPolling : existant.length;
      const rsi = existant.slice(debutRsi, finRsi).trimEnd();
      if (rsi && !morceaux.some((m) => m.includes(rsi.slice(0, 40)))) morceaux.push(rsi);
    }
    return morceaux.length ? `\n${morceaux.join('\n\n')}\n` : '';
  } catch {
    // Fichier absent ou illisible : dégradation silencieuse (jamais d'erreur).
    return '';
  }
}

async function main() {
  const status = await generateStatus();
  const md = renderMD(status);
  // Écriture atomique via verrou (bus unique des coordinateurs).
  await withLock(async () => {
    fs.writeFileSync(STATUS_FILE, md + preserverSections(), 'utf-8');
  });
}

main().catch((e) => console.error('Erreur coord-status:', e));
