#!/usr/bin/env node

/**
 * Script QA complet pour MidasERP
 * Exécute lint, check:env, typecheck (tsc --noEmit), test, build en séquence stricte,
 * avec résolution des binaires Windows (npm.cmd / npx.cmd) et repli node_modules/.bin
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Racine du projet = parent du dossier `scripts/` contenant ce fichier
// (attention : `dirname(fileURLToPath(...))` ne donne que `.../scripts`)
const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const estWindows = process.platform === 'win32';

// Extensions à tester pour un binaire (Windows : npm.cmd, node.exe, …)
const EXTENSIONS = estWindows ? ['.cmd', '.bat', '.exe', ''] : [''];

// Compteurs pour résumé
let passed = 0;
let failed = 0;
let skipped = 0;
let avertis = 0;
let etapesExecutees = 0;

/**
 * Arguments de repli si `npm run <script>` est indisponible :
 * lancement direct du binaire local (node_modules/.bin)
 */
const ARGUMENTS_REPLI = {
  eslint: ['--max-warnings', '0'],
  tsc: ['--noEmit'],
  vitest: ['run'],
  next: ['build'],
  node: ['scripts/check-env-alignment.mjs']
};

/**
 * Cherche un exécutable sur le PATH système
 * @param {string} nom - Nom du fichier binaire (ex: "npm.cmd", "node.exe")
 * @returns {string|null} Chemin complet si trouvé, sinon null
 */
function trouverSurPath(nom) {
  const chemins = (process.env.PATH || process.env.Path || '')
    .split(delimiter)
    .filter(Boolean);

  for (const repertoire of chemins) {
    const chemin = join(repertoire, nom);
    if (existsSync(chemin)) return chemin;
  }

  return null;
}

/**
 * Résout un binaire : node_modules/.bin en priorité (repli local),
 * puis le PATH système (npm/npx installés avec Node), puis le nom nu.
 * @param {string} nom - Nom du binaire (ex: "eslint", "tsc", "npm", "node")
 * @returns {{commande: string, shell: boolean}} Exécutable à lancer
 */
function resoudreBinaire(nom) {
  const binLocal = join(rootDir, 'node_modules', '.bin');

  // Méthode 1 : node_modules/.bin (marche même si le PATH système est incomplet)
  for (const extension of EXTENSIONS) {
    const chemin = join(binLocal, `${nom}${extension}`);
    if (existsSync(chemin)) return { commande: chemin, shell: estWindows };
  }

  // Méthode 2 : PATH système (npm.cmd / npx.cmd / node.exe)
  for (const extension of EXTENSIONS) {
    const chemin = trouverSurPath(`${nom}${extension}`);
    if (chemin) return { commande: chemin, shell: estWindows };
  }

  // Méthode 3 : dernier recours — nom nu, échec propre signalé par `error`
  return { commande: estWindows ? `${nom}.cmd` : nom, shell: estWindows };
}

/**
 * Lance un processus avec la résolution adaptée à la plateforme.
 * Sur Windows, Node refuse de lancer un `.cmd` sans shell (EINVAL) :
 * on passe alors la commande entière en une seule chaîne et un tableau
 * d'arguments vide, ce qui évite l'avertissement de dépréciation DEP0190.
 * @param {string} commande - Exécutable déjà résolu par resoudreBinaire()
 * @param {string[]} args - Arguments de la commande
 * @returns {import('node:child_process').ChildProcess}
 */
function lancer(commande, args) {
  const options = {
    cwd: rootDir,
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env, FORCE_COLOR: '0' }
  };

  if (estWindows) {
    options.shell = true;
    // Le chemin du binaire peut contenir des espaces (C:\Program Files\…) :
    // il doit être entre guillemets, sinon cmd.exe s'arrête au premier espace.
    const commandeQuotee = /\s/.test(commande) ? `"${commande}"` : commande;
    return spawn(`${commandeQuotee} ${args.join(' ')}`.trim(), [], options);
  }

  return spawn(commande, args, options);
}

/**
 * Exécute une étape QA (`npm run <script>`) avec repli direct sur le binaire local
 * @param {object} etape - Étape à exécuter
 * @param {string} etape.packageName - Nom du package (ex: "eslint", "tsc", "next")
 * @param {string} etape.scriptName - Nom du script npm (ex: "lint", "typecheck", "build")
 * @param {string} etape.label - Libellé français de l'étape
 * @param {boolean} [etape.avertissementSiCodeZero] - Si vrai, un code retour 0 est
 *   compté comme avertissement non bloquant (cas de check:env qui sort 0 avec des
 *   avertissements) plutôt que comme succès
 * @returns {Promise<{success: boolean, output: string, error: string, duration: number}>}
 */
async function runCommand({ packageName, scriptName, label, avertissementSiCodeZero = false }) {
  const startTime = Date.now();
  let output = '';
  let error = '';
  let success = false;

  etapesExecutees++;

  console.log(`\n${'═'.repeat(60)}`);
  console.log(`▶ [${label}] Exécution: npm run ${scriptName}`);
  console.log(`  Package: ${packageName}`);
  console.log(`${'─'.repeat(60)}`);

  const npm = resoudreBinaire('npm');

  return new Promise((resolve) => {
    // Méthode 1: npm run <script> (binaire npm résolu : npm.cmd sur Windows)
    const child = lancer(npm.commande, ['run', scriptName]);

    child.stdout.on('data', (data) => {
      output += data.toString();
    });

    child.stderr.on('data', (data) => {
      error += data.toString();
    });

    child.on('close', (code) => {
      const duration = Date.now() - startTime;
      success = code === 0;

      if (success && avertissementSiCodeZero) {
        console.log(`⚠ Avertissement non bloquant (code 0) en ${duration}ms`);
        avertis++;
      } else if (success) {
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
      console.log(`✗ Erreur d'exécution: ${err.message}`);

      // Méthode 2: Fallback vers node_modules/.bin si npm est introuvable
      console.log(`  Tentative repli vers node_modules/.bin/${packageName}...`);

      const repli = resoudreBinaire(packageName);
      const scriptArgs = ARGUMENTS_REPLI[packageName] || [];

      console.log(`  Repli: ${repli.commande} ${scriptArgs.join(' ')}`.trim());

      const fallbackChild = lancer(repli.commande, scriptArgs);

      fallbackChild.stdout.on('data', (data) => {
        output += data.toString();
      });

      fallbackChild.stderr.on('data', (data) => {
        error += data.toString();
      });

      fallbackChild.on('close', (fallbackCode) => {
        const fallbackDuration = Date.now() - startTime;
        success = fallbackCode === 0;

        if (success) {
          console.log(`✓ Repli réussi en ${fallbackDuration}ms`);
          passed++;
        } else {
          console.log(`✗ Repli échoué (code: ${fallbackCode}) en ${fallbackDuration}ms`);
          failed++;
        }

        resolve({ success, output, error, duration: fallbackDuration });
      });

      fallbackChild.on('error', (fallbackErr) => {
        console.log(`✗ Repli également échoué: ${fallbackErr.message}`);
        resolve({
          success: false,
          output,
          error: `${error}\n${fallbackErr.message}`,
          duration: Date.now() - startTime
        });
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
  console.log(`  📌 Étapes exécutées: ${etapesExecutees}`);
  console.log(`  ✅ Passés:  ${passed}`);
  console.log(`  ❌ Échoués:  ${failed}`);
  console.log(`  ⚠️  Avertissements non bloquants: ${avertis}`);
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

  // Séquence: lint → check:env → typecheck → test → build
  // (ordre CI lint → test → build conservé ; check:env et tsc --noEmit ajoutés)
  const tests = [
    { packageName: 'eslint', scriptName: 'lint', label: 'Lint' },
    {
      packageName: 'node',
      scriptName: 'check:env',
      label: 'Alignement env (avertissements)',
      avertissementSiCodeZero: true
    },
    { packageName: 'tsc', scriptName: 'typecheck', label: 'Typecheck (tsc --noEmit)' },
    { packageName: 'vitest', scriptName: 'test', label: 'Tests' },
    { packageName: 'next', scriptName: 'build', label: 'Build' }
  ];

  for (const test of tests) {
    await runCommand(test);
  }

  printSummary();
}

main().catch((err) => {
  console.error('Erreur inattendue:', err);
  process.exit(1);
});
