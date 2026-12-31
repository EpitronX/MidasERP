#!/usr/bin/env node

/**
 * Wrapper TypeScript pour lint-staged
 * Lance `tsc --noEmit` (sans arguments) et propage le code de sortie
 */

import { spawn } from 'node:child_process';
import { platform } from 'node:os';

// Sur Windows, `npx` doit être lancé via `npx.cmd` (sinon ENOENT avec shell:false,
// ou échec d'invocation avec shell:true selon l'environnement).
const npx = platform() === 'win32' ? 'npx.cmd' : 'npx';

const child = spawn(npx, ['tsc', '--noEmit'], {
  stdio: 'inherit',
  shell: true
});

child.on('exit', (code) => {
  process.exit(code ?? 1);
});
