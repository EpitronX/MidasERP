#!/usr/bin/env node
// Vérification lecture seule de la cohérence schéma / migrations Drizzle.
// - src/db/ doit contenir au moins un fichier de schéma (schema*.ts).
// - drizzle/ doit contenir un _journal.json et au moins un fichier .sql.
// Sort : code 0 si tout est présent, code 1 sinon (message d'erreur clair).

import { readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = dirname(dirname(fileURLToPath(import.meta.url)));

const erreurs = [];

// 1. Fichiers de schéma dans src/db/
const repertoireDb = join(RACINE, "src", "db");
if (!existsSync(repertoireDb)) {
  erreurs.push(`Répertoire absent : src/db/`);
} else {
  const schemas = readdirSync(repertoireDb).filter(
    (f) => /^schema.*\.ts$/.test(f) && !f.endsWith(".test.ts"),
  );
  if (schemas.length === 0) {
    erreurs.push(
      `Aucun fichier de schéma trouvé dans src/db/ (attendu : schema.ts, schema-metier.ts, …).`,
    );
  }
}

// 2. Journal de migrations Drizzle (drizzle/meta/_journal.json, ou drizzle/_journal.json)
const repertoireDrizzle = join(RACINE, "drizzle");
if (!existsSync(repertoireDrizzle)) {
  erreurs.push(`Répertoire absent : drizzle/ (aucune migration générée).`);
} else {
  const journal = join(repertoireDrizzle, "meta", "_journal.json");
  const journalRacine = join(repertoireDrizzle, "_journal.json");
  if (!existsSync(journal) && !existsSync(journalRacine)) {
    erreurs.push(
      `Journal de migrations introuvable : drizzle/meta/_journal.json (ni drizzle/_journal.json).`,
    );
  }

  // 3. Au moins un fichier SQL de migration
  const sql = readdirSync(repertoireDrizzle).filter((f) => f.endsWith(".sql"));
  if (sql.length === 0) {
    erreurs.push(
      `Aucune migration SQL trouvée dans drizzle/ (attendu : fichiers NNNN_*.sql).`,
    );
  }
}

if (erreurs.length > 0) {
  console.error("Échec de la vérification schéma/migrations :");
  for (const e of erreurs) {
    console.error(`  - ${e}`);
  }
  process.exitCode = 1;
} else {
  console.log(
    "OK : schémas src/db/ présents, journal et migrations SQL dans drizzle/.",
  );
  process.exitCode = 0;
}