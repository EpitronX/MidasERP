/**
 * Applique les migrations Drizzle en mode autocommit (hors transaction).
 *
 * Pourquoi : certaines operations PostgreSQL (ex. ALTER TYPE ... ADD VALUE)
 * sont interdites dans un bloc transactionnel. drizzle-kit execute les migrations
 * dans une transaction, ce qui bloque ces cas. Ce script execute chaque statement
 * en autocommit.
 *
 * Points critiques (compatibilite drizzle-kit) :
 * - Hash = SHA-256 hex du contenu SQL BRUT du fichier complet (comme
 *   drizzle-orm/migrator.js -> readMigrationFiles()).
 * - Journal = drizzle/meta/_journal.json (ordre idx / when).
 * - Split = sur "--> statement-breakpoint" ; chaque chunk non vide est execute
 *   separement en autocommit.
 * - Bookkeeping = table drizzle.__drizzle_migrations (id serial, hash text,
 *   created_at bigint) - meme schema/table/forme que drizzle-kit par defaut.
 *
 * Idempotence : si le hash (ou le created_at/when) est deja present dans la
 * table de suivi, la migration est ignoree.
 *
 * Usage :
 *   npx tsx scripts/appliquer-migrations-autocommit.ts
 *
 * Prerequis :
 *   - DATABASE_URL defini dans l'environnement
 *   - drizzle/meta/_journal.json et drizzle/*.sql presents
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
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

const MIGRATIONS_SCHEMA = "drizzle";
const MIGRATIONS_TABLE = "__drizzle_migrations";
const JOURNAL_RELATIVE_PATH = join("drizzle", "meta", "_journal.json");
const DRIZZLE_DIR = "drizzle";
const BREAKPOINT = "--> statement-breakpoint";

function logInfo(message: string): void {
  console.log(`[migrations-autocommit] ${message}`);
}

function logError(message: string): void {
  console.error(`[migrations-autocommit] ERREUR: ${message}`);
}

/**
 * Hash identique a drizzle-kit / drizzle-orm :
 * SHA-256 hex du contenu COMPLET du fichier SQL (brut).
 * Ref : node_modules/drizzle-orm/migrator.js -> readMigrationFiles()
 *       node_modules/drizzle-orm/pg-core/dialect.js (migrate)
 */
function computeDrizzleHash(sqlFileContent: string): string {
  return createHash("sha256").update(sqlFileContent).digest("hex");
}

function readJournal(projectRoot: string): Journal {
  const journalAbsPath = resolve(projectRoot, JOURNAL_RELATIVE_PATH);
  if (!existsSync(journalAbsPath)) {
    throw new Error(`Journal introuvable: ${journalAbsPath}`);
  }

  const raw = readFileSync(journalAbsPath, "utf-8");
  const parsed = JSON.parse(raw) as Journal;

  if (!parsed || !Array.isArray(parsed.entries)) {
    throw new Error(`Journal invalide (champ "entries" manquant): ${journalAbsPath}`);
  }

  return parsed;
}

function readMigrationSql(projectRoot: string, tag: string): string {
  const migrationPath = resolve(projectRoot, DRIZZLE_DIR, `${tag}.sql`);
  if (!existsSync(migrationPath)) {
    throw new Error(`Fichier de migration introuvable: ${migrationPath}`);
  }
  // Lecture brute (UTF-8) : le hash doit porter sur le contenu du fichier complet.
  return readFileSync(migrationPath, "utf-8");
}

/**
 * Supprime un BOM UTF-8 (U+FEFF) en tete de contenu SQL.
 * Defensif : certains fichiers de migration peuvent etre ecrits avec un BOM
 * (PowerShell here-string, editeur Windows), que Postgres rejette en tete du
 * premier statement. Le hash de bookkeeping reste calcule sur le contenu brut
 * lu (compatibilite drizzle-kit) ; seul le contenu execute est nettoye.
 */
function stripUtf8Bom(sqlContent: string): string {
  return sqlContent.charCodeAt(0) === 0xfeff ? sqlContent.slice(1) : sqlContent;
}

/**
 * Decoupe un fichier de migration en statements, comme drizzle-orm :
 * split sur "--> statement-breakpoint", puis on ne garde que les chunks non vides.
 */
function splitStatements(sqlContent: string): string[] {
  return sqlContent
    .split(BREAKPOINT)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 0);
}

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function qualifiedTable(): string {
  return `${quoteIdent(MIGRATIONS_SCHEMA)}.${quoteIdent(MIGRATIONS_TABLE)}`;
}

function formatPgError(error: unknown): string {
  if (!error || typeof error !== "object") return String(error);
  const e = error as {
    code?: string;
    message?: string;
    detail?: string;
    where?: string;
    hint?: string;
    position?: string;
  };
  const parts = [
    e.code ? `code=${e.code}` : null,
    e.message ? `message=${e.message}` : null,
    e.detail ? `detail=${e.detail}` : null,
    e.hint ? `hint=${e.hint}` : null,
    e.position ? `position=${e.position}` : null,
    e.where ? `where=${e.where}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" | ") : String(error);
}

async function ensureBookkeepingTable(sql: postgres.Sql): Promise<void> {
  // Meme structure que drizzle-kit (pg-core/dialect.js migrate()).
  await sql.unsafe(`CREATE SCHEMA IF NOT EXISTS ${quoteIdent(MIGRATIONS_SCHEMA)}`);
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS ${qualifiedTable()} (
      id serial PRIMARY KEY,
      hash text NOT NULL,
      created_at bigint
    )
  `);
}

async function loadAppliedMigrations(sql: postgres.Sql): Promise<{
  hashes: Set<string>;
  createdAts: Set<number>;
}> {
  const rows = await sql.unsafe<MigrationRow[]>(
    `SELECT id, hash, created_at FROM ${qualifiedTable()}`,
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
    `INSERT INTO ${qualifiedTable()} ("hash", "created_at") VALUES ($1, $2)`,
    [hash, createdAt],
  );
}

function isMainModule(): boolean {
  const argv1 = process.argv[1];
  if (!argv1) return false;
  try {
    return resolve(argv1) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

export async function appliquerMigrationsAutocommit(options?: {
  databaseUrl?: string;
  projectRoot?: string;
}): Promise<{ applied: number; skipped: number; total: number }> {
  const databaseUrl = options?.databaseUrl ?? process.env.DATABASE_URL;
  if (!databaseUrl || databaseUrl.trim().length === 0) {
    throw new Error(
      "DATABASE_URL est requis. Exemple: DATABASE_URL=postgres://user:pass@host:5432/db npx tsx scripts/appliquer-migrations-autocommit.ts",
    );
  }

  const projectRoot = options?.projectRoot ?? process.cwd();
  const journal = readJournal(projectRoot);
  const entries = [...journal.entries].sort((a, b) => a.idx - b.idx);

  logInfo(`Journal: ${entries.length} migration(s) trouvee(s) (${JOURNAL_RELATIVE_PATH})`);
  logInfo(
    `Mode: autocommit (aucune transaction). Table de suivi: ${MIGRATIONS_SCHEMA}.${MIGRATIONS_TABLE}`,
  );

  const sql = postgres(databaseUrl, {
    max: 1,
    onnotice: () => {
      // Bruit notice reduit ; les erreurs restent remontees.
    },
  });

  let appliedCount = 0;
  let skippedCount = 0;

  try {
    await ensureBookkeepingTable(sql);
    const applied = await loadAppliedMigrations(sql);

    for (const entry of entries) {
      const { tag, idx, when } = entry;

      if (typeof tag !== "string" || tag.length === 0) {
        throw new Error(`Entree de journal invalide (tag manquant) a l'idx ${String(idx)}`);
      }
      if (typeof when !== "number" || !Number.isFinite(when)) {
        throw new Error(
          `Entree de journal invalide (when manquant/invalide) pour ${tag} (idx ${String(idx)})`,
        );
      }

      const content = readMigrationSql(projectRoot, tag);
      const hash = computeDrizzleHash(content);

      // Idempotence : hash deja applique (ou created_at/when deja connu).
      if (applied.hashes.has(hash) || applied.createdAts.has(when)) {
        skippedCount++;
        logInfo(`IGNORE  idx=${idx} tag=${tag} (deja present dans la table de suivi)`);
        continue;
      }

      // Durcissement defensif : strip BOM avant parsing/execution (Postgres rejette U+FEFF).
      const statements = splitStatements(stripUtf8Bom(content));
      logInfo(
        `APPLIQUE idx=${idx} tag=${tag} statements=${statements.length} hash=${hash.slice(0, 12)}...`,
      );

      // Execution AUTOCOMMIT : chaque chunk est une requete separee (pas de transaction).
      for (let i = 0; i < statements.length; i++) {
        const statement = statements[i];
        const statementPreview = statement.replace(/\s+/g, " ").slice(0, 140);
        try {
          await sql.unsafe(statement);
        } catch (error) {
          logError(
            `Echec idx=${idx} tag=${tag} stmt=${i + 1}/${statements.length}: ${statementPreview}`,
          );
          logError(`Detail: ${formatPgError(error)}`);
          throw error;
        }
      }

      // Bookkeeping enregistre APRES succes de tous les chunks (autocommit).
      await markMigrationApplied(sql, hash, when);
      applied.hashes.add(hash);
      applied.createdAts.add(when);
      appliedCount++;
      logInfo(`OK      idx=${idx} tag=${tag} (enregistre dans ${MIGRATIONS_SCHEMA}.${MIGRATIONS_TABLE})`);
    }

    logInfo(
      `Termine. appliquees=${appliedCount} ignorees=${skippedCount} total=${entries.length}`,
    );

    return { applied: appliedCount, skipped: skippedCount, total: entries.length };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function main(): Promise<void> {
  try {
    await appliquerMigrationsAutocommit();
  } catch (error) {
    logError(formatPgError(error));
    process.exitCode = 1;
  }
}

if (isMainModule()) {
  void main();
}