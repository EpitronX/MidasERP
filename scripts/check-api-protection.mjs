/**
 * Script: check-api-protection.mjs
 * Scan src/app/api/**/route.ts - report routes missing required security verifiers.
 * Required verifier patterns (any of these being present is considered protected):
 *   - verifierDroit
 *   - verifierDroitApiPublique
 *   - verifierDroitApiV1
 *   - refuserSiCleInterneInvalide
 *   - secretDispatchValide
 *   - constructEvent
 * Routes that do NOT contain any of these patterns are reported as unprotected.
 */

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const API_DIR = new URL('../src/app/api', new URL(import.meta.url).pathname);
const VERIFIERS = [
  'verifierDroit',
  'verifierDroitApiPublique',
  'verifierDroitApiV1',
  'refuserSiCleInterneInvalide',
  'secretDispatchValide',
  'constructEvent',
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
  const missing = {
    ['verifierDroit']: [],
    ['verifierDroitApiPublique']: [],
    ['verifierDroitApiV1']: [],
    ['refuserSiCleInterneInvalide']: [],
    ['secretDispatchValide']: [],
    ['constructEvent']: [],
  };

  for (const file of routeFiles) {
    const content = await readFile(file, 'utf-8');
    const hasVerifier = VERIFIERS.some((v) => content.includes(v));
    if (hasVerifier) {
      protectedCount++;
    } else {
      unprotectedCount++;
      for (const v of VERIFIERS) {
        missing[v].push(file);
      }
    }
  }

  // Print report
  console.log('=== API Protection Report ===');
  console.log(`Total route.ts files: ${routeFiles.length}`);
  console.log(`Protected (has at least one verifier): ${protectedCount}`);
  console.log(`Unprotected (missing all verifiers): ${unprotectedCount}\n`);

  console.log('Unprotected routes details:');
  for (const [verifier, files] of Object.entries(missing)) {
    if (files.length) {
      console.log(`\nRoute(s) missing "${verifier}" (${files.length}):`);
      files.forEach((f) => console.log(`  - ${f}`));
    }
  }

  // Exit code 0 as requested
  process.exit(0);
}

main().catch((err) => {
  console.error('Error running check-api-protection.mjs:', err);
  process.exit(1);
});