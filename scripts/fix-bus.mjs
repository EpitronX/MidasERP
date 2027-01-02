import * as fs from 'fs';
import * as path from 'path';

const LOG_FILE = path.join(process.cwd(), 'docs', 'phase1-coord-log.md');
const REGISTRY_FILE = path.join(process.cwd(), 'docs', 'phase1-coord-registry.md');

function fixLogEncoding() {
  let content = fs.readFileSync(LOG_FILE, 'utf-8');
  // Fix mojibake common patterns
  content = content.replace(/Ã©/g, 'é')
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
  
  // Ensure UTF-8 without BOM
  fs.writeFileSync(LOG_FILE, content, 'utf-8');
  console.log('✅ Log encoding fixed');
}

function fixLogFormat() {
  let content = fs.readFileSync(LOG_FILE, 'utf-8');
  const lines = content.split('\n');
  const fixedLines = [];
  
  for (const line of lines) {
    if (!line.trim()) {
      fixedLines.push(line);
      continue;
    }
    // Ensure lines that should be table rows start with |
    if (line.match(/^(CONNECT|TASK|REPORT|AUDIT|WAIT|HEARTBEAT|ACK COORD1|GO COORD1|INSTRUCTION COORD1)/) && !line.startsWith('|')) {
      fixedLines.push('| ' + line);
    } else {
      fixedLines.push(line);
    }
  }
  
  fs.writeFileSync(LOG_FILE, fixedLines.join('\n'), 'utf-8');
  console.log('✅ Log format fixed');
}

function deduplicateRegistry() {
  let content = fs.readFileSync(REGISTRY_FILE, 'utf-8');
  const lines = content.split('\n');
  const seen = new Set();
  const fixedLines = [];
  
  for (const line of lines) {
    if (line.startsWith('| coord-')) {
      const idMatch = line.match(/\| (coord-[^|]+) \|/);
      if (idMatch && seen.has(idMatch[1])) {
        console.log(`🗑️ Removing duplicate: ${idMatch[1]}`);
        continue;
      }
      if (idMatch) seen.add(idMatch[1]);
    }
    fixedLines.push(line);
  }
  
  fs.writeFileSync(REGISTRY_FILE, fixedLines.join('\n'), 'utf-8');
  console.log('✅ Registry deduplicated');
}

function main() {
  console.log('🔧 Fixing bus issues...');
  fixLogEncoding();
  fixLogFormat();
  deduplicateRegistry();
  console.log('✅ Bus fix complete');
}

main();
