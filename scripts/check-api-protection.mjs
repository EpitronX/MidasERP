import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const API_DIR = join(ROOT, 'src', 'app', 'api');

const VERIFIERS = [
  'verifierDroit',
  'verifierDroitApiPublique',
  'verifierDroitApiV1',
  'refuserSiCleInterneInvalide',
  'secretDispatchValide',
  'constructEvent',
  'secret',
  'webhook',
];

async function walkDir(dir) {
  const results = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = await walkDir(full);
      results.push(...sub);
    } else if (entry.isFile() && entry.name === 'route.ts') {
      results.push(full);
    }
  }
  return results;
}

async function main() {
  const routeFiles = await walkDir(API_DIR);
  console.log(`Found ${routeFiles.length} route.ts files under ${API_DIR}\n`);

  let protectedCount = 0;
  let unprotectedCount = 0;
  const unprotectedFiles = [];

  for (const file of routeFiles) {
    const content = await readFile(file, 'utf-8');
    const hasVerifier = VERIFIERS.some((v) => content.includes(v));
    if (hasVerifier) {
      protectedCount++;
    } else {
      unprotectedCount++;
      unprotectedFiles.push(file);
    }
  }

  console.log('=== API Protection Report ===');
  console.log(`Total route.ts files: ${routeFiles.length}`);
  console.log(`Protected (has at least one verifier): ${protectedCount}`);
  console.log(`Unprotected (missing all verifiers): ${unprotectedCount}\n`);

  if (unprotectedFiles.length) {
    console.log('Unprotected routes:');
    unprotectedFiles.forEach((f) => console.log(`  - ${f}`));
  }

  process.exit(0);
}

main().catch((err) => {
  console.error('Error running check-api-protection.mjs:', err);
  process.exit(1);
});