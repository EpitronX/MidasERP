#!/usr/bin/env node
import fs from "fs";
import { readFile } from "fs/promises";
import { join } from "path";

const DRIZZLE_DIR = join(process.cwd(), "drizzle");
const JOURNAL_PATH = join(DRIZZLE_DIR, "meta", "_journal.json");

// Lire le journal
const journalContent = await readFile(JOURNAL_PATH, "utf-8");
const journal = JSON.parse(journalContent);

// Extraire les tags du journal
const journalTags = new Set(journal.entries.map((e) => e.tag));

// Lister tous les fichiers .sql dans drizzle/
const sqlFiles = fs.readdirSync(DRIZZLE_DIR, { withFileTypes: true })
  .filter((dirent) => dirent.isFile() && dirent.name.endsWith(".sql"))
  .map((dirent) => dirent.name.replace(".sql", ""));

const sqlFileNames = new Set(sqlFiles);

// Vérifier : chaque tag du journal doit avoir un .sql correspondant
const missingSql = [...journalTags].filter((tag) => !sqlFileNames.has(tag));
// Vérifier : chaque .sql doit avoir une entrée dans le journal
const missingJournal = [...sqlFileNames].filter((name) => !journalTags.has(name));

if (missingSql.length > 0 || missingJournal.length > 0) {
  console.error("=== Désynchronisation entre le journal de migration et les fichiers SQL ===");
  if (missingSql.length > 0) {
    console.error(`\nTags dans le journal mais sans fichier SQL correspondant (${missingSql.length}) :`);
    for (const tag of missingSql) {
      console.error(`  - ${tag}`);
    }
  }
  if (missingJournal.length > 0) {
    console.error(`\nFichiers SQL sans tag correspondant dans le journal (${missingJournal.length}) :`);
    for (const name of missingJournal) {
      console.error(`  - ${name}`);
    }
  }
  process.exit(1);
} else {
  console.log("Toutes les entrées du journal ont un fichier SQL correspondant et vice-versa.");
  process.exit(0);
}