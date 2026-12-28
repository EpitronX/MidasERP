import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const ADR_DIR = join('docs', 'adr');
const README_PATH = join(ADR_DIR, 'README.md');

async function main() {
  const files = await readdir(ADR_DIR);
  const mdFiles = files.filter(f => /^000\d+\.md$/.test(f));
  const refsSet = new Set();

  const readmeContent = await readFile(README_PATH, 'utf8');
  for (const match of readmeContent.matchAll(/000\d+\.md/g)) {
    refsSet.add(match[0]);
  }

  for (const file of mdFiles) {
    if (!refsSet.has(file)) {
      console.error(`Missing reference in ${README_PATH}: ${file}`);
      process.exit(1);
    }
  }

  console.log('All 000*.md files are referenced in README.md');
  process.exit(0);
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});