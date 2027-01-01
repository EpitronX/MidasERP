/**
 * Applique les migrations Drizzle en mode autocommit (hors transaction).
 *
 * Pourquoi : PostgreSQL interdit certaines opérations (ex. ALTER TYPE ... ADD VALUE)
 * dans un bloc transactionnel. drizzle-kit exécute les migrations dans une transaction,
 * ce qui bloque ces cas. Ce script exécute chaque statement en autocommit.
 *
 * Usage :
 *   npx tsx scripts/appliquer-migrations-autocommit.ts
 *
 * Prérequis :
 *   - DATABASE_URL défini dans l'environnement
 *   - Fichiers drizzle/meta/_journal.json et drizzle/*.sql présents (non modifiés)
 *
 * Idempotent : les migrations déjà enregistrées dans __drizzle_migrations_autocommit
 * sont ignorées. Les erreurs PostgreSQL duplicate_object (42710) sur un statement
 * sont journalisées puis ignorées pour permettre la reprise.
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import postgres from "postgres";

type JournalEntry = {
  idx: number;
  version: string;
  when: number;
  tag: string;
  breakpoints?: boolean;
};

type Journal = {
  version: string;
  dialect: string;
  entries: JournalEntry[];
};

type MigrationRow = {
  id: number;
  hash: string;
  created_at: string | number | null;
};

const BOOKKEEPING_TABLE = "__drizzle_migrations_autocommit";
const JOURNAL_PATH = join("drizzle", "meta", "_journal.json");
const DRIZZLE_DIR = "drizzle";

function logInfo(message: string): void {
  console.log(`[migrations-autocommit] ${message}`);
}

function logWarn(message: string): void {
  console.warn(`[migrations-autocommit] AVERTISSEMENT: ${message}`);
}

function logError(message: string): void {
  console.error(`[migrations-autocommit] ERREUR: ${message}`);
}

/**
 * Calcule le hash d'une migration exactement comme drizzle-orm :
 * SHA-256 hex du contenu complet du fichier SQL (toString() / UTF-8).
 * Réf : node_modules/drizzle-orm/migrator.js -> readMigrationFiles()
 */
function computeDrizzleHash(sqlFileContent: string): string {
  return createHash("sha256").update(sqlFileContent).digest("hex");
}

function readJournal(projectRoot: string): Journal {
  const journalAbsPath = resolve(projectRoot, JOURNAL_PATH);
  if (!existsSync(journalAbsPath)) {
    throw new Error(`Journal introuvable: ${journalAbsPath}`);
  }

  const raw = readFileSync(journalAbsPath, "utf-8");
  const parsed = JSON.parse(raw) as Journal;

  if (!parsed || !Array.isArray(parsed.entries)) {
    throw new Error(`Journal invalide (entries manquant): ${journalAbsPath}`);
  }

  return parsed;
}

function readMigrationSql(projectRoot: string, tag: string): string {
  const migrationPath = resolve(projectRoot, DRIZZLE_DIR, `${tag}.sql`);
  if (!existsSync(migrationPath)) {
    throw new Error(`Fichier de migration introuvable: ${migrationPath}`);
  }
  return readFileSync(migrationPath, "utf-8");
}

function splitStatements(sqlContent: string): string[] {
  // Même séparateur que drizzle-orm/migrator.js, avec trim + filtrage des vides.
  return sqlContent
    .split("--> statement-breakpoint")
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 0);
}

function isDuplicateObjectError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const maybe = error as { code?: string; message?: string };
  // 42710 = duplicate_object (type, objet déjà existant)
  return maybe.code === "42710";
}

function formatPgError(error: unknown): string {
  if (!error || typeof error !== "object") return String(error);
  const e = error as {
    code?: string;
    message?: string;
    detail?: string;
    where?: string;
    routine?: string;
  };
  const parts = [
    e.code ? `code=${e.code}` : null,
    e.message ? `message=${e.message}` : null,
    e.detail ? `detail=${e.detail}` : null,
    e.where ? `where=${e.where}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" | ") : String(error);
}

async function ensureBookkeepingTable(sql: postgres.Sql): Promise<void> {
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS "${BOOKKEEPING_TABLE}" (
      id serial PRIMARY KEY,
      created_at bigint,
      hash text
    )
  `);
}

async function loadAppliedMigrations(sql: postgres.Sql): Promise<{
  hashes: Set<string>;
  createdAts: Set<number>;
}> {
  const rows = await sql.unsafe<MigrationRow[]>(
    `SELECT id, hash, created_at FROM "${BOOKKEEPING_TABLE}"`,
  );

  const hashes = new Set<string>();
  const createdAts = new Set<number>();

  for (const row of rows) {
    if (typeof row.hash === "string" && row.hash.length > 0) {
      hashes.add(row.hash);
    }
    if (row.created_at !== null && row.created_at !== undefined) {
      const n = Number(row.created_at);
      if (!Number.isNaN(n)) {
        createdAts.add(n);
      }
    }
  }

  return { hashes, createdAts };
}

async function markMigrationApplied(
  sql: postgres.Sql,
  hash: string,
  createdAt: number,
): Promise<void> {
  await sql.unsafe(
    `INSERT INTO "${BOOKKEEPING_TABLE}" ("hash", "created_at") VALUES ($1, $2)`,
    [hash, createdAt],
  );
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || databaseUrl.trim().length === 0) {
    throw new Error(
      "DATABASE_URL est requis. Exemple: DATABASE_URL=postgres://user:pass@host:5432/db npx tsx scripts/appliquer-migrations-autocommit.ts",
    );
  }

  const projectRoot = process.cwd();
  const journal = readJournal(projectRoot);
  const entries = [...journal.entries].sort((a, b) => a.idx - b.idx);

  logInfo(`Journal: ${entries.length} migration(s) trouvée(s) dans ${JOURNAL_PATH}`);
  logInfo(`Mode: autocommit (aucune transaction). Table de suivi: ${BOOKKEEPING_TABLE}`);

  const sql = postgres(databaseUrl, {
    max: 1,
    onnotice: () => {
      // Réduit le bruit; les erreurs restent remontées.
    },
  });

  let appliedCount = 0;
  let skippedCount = 0;
  let duplicateObjectCount = 0;

  try {
    await ensureBookkeepingTable(sql);
    const applied = await loadAppliedMigrations(sql);

    for (const entry of entries) {
      const tag = entry.tag;
      const idx = entry.idx;
      const when = entry.when;

      if (typeof tag !== "string" || tag.length === 0) {
        throw new Error(`Entrée de journal invalide (tag manquant) à l'idx ${idx}`);
      }
      if (typeof when !== "number" || !Number.isFinite(when)) {
        throw new Error(`Entrée de journal invalide (when manquant/invalide) pour ${tag} (idx ${idx})`);
      }

      const content = readMigrationSql(projectRoot, tag);
      const hash = computeDrizzleHash(content);

      // Idempotence : déjà appliquée selon la table de suivi (hash ou timestamp/idx journal).
      if (applied.hashes.has(hash) || applied.createdAts.has(when)) {
        skippedCount++;
        logInfo(`IGNORE  idx=${idx} tag=${tag} (déjà présent dans ${BOOKKEEPING_TABLE})`);
        continue;
      }

      const statements = splitStatements(content);
      logInfo(
        `APPLIQUE idx=${idx} tag=${tag} statements=${statements.length} hash=${hash.slice(0, 12)}…`,
      );

      for (let i = 0; i < statements.length; i++) {
        const statement = statements[i];
        const statementPreview = statement.replace(/\s+/g, " ").slice(0, 120);
        try {
          await sql.unsafe(statement);
        } catch (error) {
          if (isDuplicateObjectError(error)) {
            duplicateObjectCount++;
            logWarn(
              `duplicate_object (42710) ignoré idx=${idx} tag=${tag} stmt=${i + 1}/${statements.length}: ${statementPreview}`,
            );
            logWarn(`Détail: ${formatPgError(error)}`);
            continue;
          }

          logError(
            `Échec idx=${idx} tag=${tag} stmt=${i + 1}/${statements.length}: ${statementPreview}`,
          );
          logError(`Détail: ${formatPgError(error)}`);
          throw error;
        }
      }

      await markMigrationApplied(sql, hash, when);
      // Met à jour l'état en mémoire pour idempotence dans le même run.
      applied.hashes.add(hash);
      applied.createdAts.add(when);
      appliedCount++;
      logInfo(`OK      idx=${idx} tag=${tag} (enregistré dans ${BOOKKEEPING_TABLE})`);
    }

    logInfo(
      `Terminé. appliquées=${appliedCount} ignorées=${skippedCount} duplicate_object_ignorés=${duplicateObjectCount} total_journal=${entries.length}`,
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error) => {
  logError(formatPgError(error));
  if (error instanceof Error && error.stack) {
    console.error(error.stack);
  }
  process.exitCode = 1;
});
