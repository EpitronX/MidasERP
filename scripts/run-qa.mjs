#!/usr/bin/env node

/**
 * Script QA complet pour MidasERP
 * Exécute lint, typecheck, test, build en séquence avec fallback node_modules/.bin
 */

import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = join(dirname(fileURLToPath(import.meta.url)), '..');
const rootDir = dirname(__dirname);

// Compteurs pour résumé
let passed = 0;
let failed = 0;
let skipped = 0;

/**
 * Exécute une commande npm en cherchant le binaire dans node_modules/.bin en fallback
 * @param {string} packageName - Nom du package (ex: "eslint", "vitest", "tsc", "next")
 * @param {string} scriptName - Nom du script npm (ex: "lint", "test", "build")
 * @param {object} options - Options d'exécution
 * @returns {Promise<{success: boolean, output: string, error: string}>}
 */
async function runCommand(packageName, scriptName, options = {}) {
  const startTime = Date.now();
  let output = '';
  let error = '';
  let success = false;

  console.log(`\n${'═'.repeat(60)}`);
  console.log(`▶ Exécution: npm run ${scriptName}`);
  console.log(`  Package: ${packageName}`);
  console.log(`${'─'.repeat(60)}`);

  return new Promise((resolve) => {
    // Méthode 1: Utiliser npm run directement
    const child = spawn('npm', ['run', scriptName], {
      cwd: rootDir,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, FORCE_COLOR: '0' }
    });

    child.stdout.on('data', (data) => {
      output += data.toString();
    });

    child.stderr.on('data', (data) => {
      error += data.toString();
    });

    child.on('close', (code) => {
      const duration = Date.now() - startTime;
      success = code === 0;

      if (success) {
        console.log(`✓ Succès en ${duration}ms`);
        passed++;
      } else {
        console.log(`✗ Échec (code: ${code}) en ${duration}ms`);
        failed++;
        if (error.trim()) {
          console.error(`  Erreur: ${error.trim().split('\n')[0]}`);
        }
      }

      resolve({ success, output, error, duration });
    });

    child.on('error', (err) => {
      const duration = Date.now() - startTime;
      console.log(`✗ Erreur d'exécution: ${err.message}`);
      
      // Méthode 2: Fallback vers node_modules/.bin si npm échoue
      console.log(`  Tentative fallback vers node_modules/.bin/${packageName}...`);
      
      const binPath = join(rootDir, 'node_modules', '.bin', packageName);
      
      // Map des scripts par package
      const packageScripts = {
        eslint: ['--max-warnings', '0'],
        tsc: ['--noEmit'],
        vitest: ['run'],
        next: ['build']
      };

      const scriptArgs = packageScripts[packageName] || [];
      
      const fallbackChild = spawn(binPath, scriptArgs, {
        cwd: rootDir,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: process.env
      });

      let fallbackOutput = '';
      let fallbackError = '';

      fallbackChild.stdout.on('data', (data) => {
        fallbackOutput += data.toString();
        output += data.toString();
      });

      fallbackChild.stderr.on('data', (data) => {
        fallbackError += data.toString();
        error += data.toString();
      });

      fallbackChild.on('close', (fallbackCode) => {
        const fallbackDuration = Date.now() - startTime;
        success = fallbackCode === 0;

        if (success) {
          console.log(`✓ Fallback réussi en ${fallbackDuration}ms`);
          passed++;
        } else {
          console.log(`✗ Fallback échoué (code: ${fallbackCode}) en ${fallbackDuration}ms`);
          failed++;
        }

        resolve({ success, output, error, duration: fallbackDuration });
      });

      fallbackChild.on('error', (fallbackErr) => {
        console.log(`✗ Fallback également échoué: ${fallbackErr.message}`);
        resolve({ success: false, output, error: `${error}\n${fallbackErr.message}`, duration: Date.now() - startTime });
      });
    });
  });
}

/**
 * Affiche un résumé final des opérations QA
 */
function printSummary() {
  console.log('\n' + '═'.repeat(60));
  console.log('📊 RÉSUMÉ QA');
  console.log('═'.repeat(60));
  console.log(`  ✅ Passés:  ${passed}`);
  console.log(`  ❌ Échoués:  ${failed}`);
  console.log(`  ⏭️  Ignorés: ${skipped}`);
  console.log('');
  
  if (failed === 0) {
    console.log('🎉 Toutes les vérifications QA ont réussi!');
    process.exit(0);
  } else {
    console.log(`⚠️  ${failed} vérification(s) ont échoué.`);
    process.exit(1);
  }
}

/**
 * Point d'entrée principal
 */
async function main() {
  console.log('🚀 Démarrage des vérifications QA...');
  console.log(`Répertoire racine: ${rootDir}`);

  // Séquence: lint → typecheck → test → build
  const tests = [
    { packageName: 'eslint', scriptName: 'lint', label: 'Lint' },
    { packageName: 'tsc', scriptName: 'build', label: 'Typecheck' },
    { packageName: 'vitest', scriptName: 'test', label: 'Tests' },
    { packageName: 'next', scriptName: 'build', label: 'Build' }
  ];

  for (const test of tests) {
    await runCommand(test.packageName, test.scriptName);
  }

  printSummary();
}

main().catch((err) => {
  console.error('Erreur inattendue:', err);
  process.exit(1);
});