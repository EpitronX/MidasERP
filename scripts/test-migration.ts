#!/usr/bin/env tsx
/**
 * T-015 (Phase 4) — Script de test de migration (voir
 * docs/phase-4-migration-plan.md).
 *
 * Deux phases :
 *  1. Audit statique (sans base de données) : cohérence
 *     drizzle/meta/_journal.json ↔ fichiers drizzle/*.sql ↔ snapshots
 *     drizzle/meta/NNNN_snapshot.json, idx séquentiels, et vérification que
 *     chaque migration est additive uniquement (aucun DROP / TRUNCATE /
 *     DELETE FROM / ALTER COLUMN destructif).
 *  2. Test dynamique (exige DATABASE_URL_TEST, jamais DATABASE_URL) : crée une
 *     base de test dédiée, y applique toutes les migrations, vérifie le
 *     compteur __drizzle_migrations et les tables clés, simule un rollback
 *     (suppression de la base), réapplique tout depuis zéro, puis supprime la
 *     base de test. Aucune donnée de production n'est lue ni écrite.
 *
 * Usage :
 *   npx tsx scripts/test-migration.ts                 # audit statique seul
 *   DATABASE_URL_TEST="postgres://..." npx tsx scripts/test-migration.ts
 *
 * Variables :
 *   DATABASE_URL_TEST   URL de connexion au serveur Postgres de test (requis
 *                       pour la phase dynamique ; la base cible est créée et
 *                       détruite par le script).
 *   TEST_MIGRATION_BASE Nom de la base de test cible (défaut
 *                       « midaserp_test_migrations » ; doit contenir « test »).
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const RACINE = dirname(dirname(fileURLToPath(import.meta.url)));
const DOSSIER_DRIZZLE = join(RACINE, "drizzle");
const CHEMIN_JOURNAL = join(DOSSIER_DRIZZLE, "meta", "_journal.json");

/** Nombre minimum de tables métier attendu dans la base publique après
 * migration (76 tables au schéma TS ; l'application journalisée en fournit
 * 75 — un fichier orphelin non journalisé est écarté — plus
 * __drizzle_migrations ; borne basse volontaire pour ne pas casser à chaque
 * ajout de table futur). */
const NOMBRE_MIN_TABLES = 70;

/** Tables devant exister après application des migrations journalisées. */
const TABLES_ATTENDUES = [
  "clients",
  "utilisateurs",
  "audit_log",
  "webhooks_livraisons",
  "modules",
  "devises",
];

type EntreeJournal = { idx: number; tag: string };
type LigneComptage = { n: number };

/** Instructions interdites : toute migration doit être additive. */
const MOTIFS_INTERDITS: { motif: RegExp; libelle: string }[] = [
  {
    motif:
      /\bDROP\s+(?:TABLE|COLUMN|SCHEMA|DATABASE|CONSTRAINT|INDEX|SEQUENCE|VIEW|FUNCTION|TRIGGER|TYPE)\b/i,
    libelle: "DROP (suppression d'objet)",
  },
  { motif: /\bTRUNCATE\b/i, libelle: "TRUNCATE" },
  { motif: /\bDELETE\s+FROM\b/i, libelle: "DELETE FROM" },
  {
    motif:
      /\bALTER\s+COLUMN\b[\s\S]*?\b(?:TYPE|DROP\s+NOT\s+NULL|DROP\s+DEFAULT|SET\s+NOT\s+NULL)\b/i,
    libelle:
      "ALTER COLUMN destructif (TYPE / DROP NOT NULL / DROP DEFAULT / SET NOT NULL)",
  },
];

// ---------------------------------------------------------------------------
// Phase 1 — audit statique (sans base de données)
// ---------------------------------------------------------------------------

function lireJournal(): EntreeJournal[] | null {
  if (!existsSync(CHEMIN_JOURNAL)) return null;
  try {
    const brut: unknown = JSON.parse(readFileSync(CHEMIN_JOURNAL, "utf-8"));
    if (typeof brut !== "object" || brut === null) return null;
    const entrees = (brut as { entries?: unknown }).entries;
    if (!Array.isArray(entrees)) return null;
    const resultats: EntreeJournal[] = [];
    for (const entree of entrees) {
      if (
        typeof entree === "object" &&
        entree !== null &&
        typeof (entree as { idx?: unknown }).idx === "number" &&
        typeof (entree as { tag?: unknown }).tag === "string"
      ) {
        resultats.push({
          idx: (entree as { idx: number }).idx,
          tag: (entree as { tag: string }).tag,
        });
      }
    }
    return resultats;
  } catch {
    return null;
  }
}

function prefixeSnapshot(tag: string): string {
  return tag.split("_")[0] ?? tag;
}

function auditerStatique(): string[] {
  const erreurs: string[] = [];
  if (!existsSync(DOSSIER_DRIZZLE)) {
    return ["Dossier drizzle/ introuvable (aucune migration générée)."];
  }
  const journal = lireJournal();
  if (journal === null) {
    return [
      "drizzle/meta/_journal.json introuvable ou illisible (créé par drizzle-kit generate).",
    ];
  }

  // 1. idx séquentiels (0..N-1) : drizzle-kit applique par idx, un trou ou un
  // doublon trahit une édition manuelle du journal.
  const idxTries = journal.map((e) => e.idx).sort((a, b) => a - b);
  idxTries.forEach((idx, rang) => {
    if (idx !== rang) {
      erreurs.push(
        `Journal : idx attendu ${rang}, trouvé ${idx} (non séquentiel).`,
      );
    }
  });

  // 2. Chaque entrée de journal doit avoir son fichier SQL et son snapshot.
  const tags = new Set(journal.map((e) => e.tag));
  for (const { tag } of journal) {
    if (!existsSync(join(DOSSIER_DRIZZLE, `${tag}.sql`))) {
      erreurs.push(`Journal : tag « ${tag} » sans fichier drizzle/${tag}.sql.`);
    }
    const prefixe = prefixeSnapshot(tag);
    if (
      !existsSync(join(DOSSIER_DRIZZLE, "meta", `${prefixe}_snapshot.json`))
    ) {
      erreurs.push(
        `Journal : tag « ${tag} » sans snapshot drizzle/meta/${prefixe}_snapshot.json.`,
      );
    }
  }

  // 3. Chaque fichier SQL doit avoir une entrée de journal, sinon
  // drizzle-kit migrate ne l'applique jamais (base neuve incomplète).
  const fichiersSql = readdirSync(DOSSIER_DRIZZLE, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".sql"))
    .map((d) => d.name.slice(0, -".sql".length));
  for (const nom of fichiersSql) {
    if (!tags.has(nom)) {
      erreurs.push(
        `Fichier drizzle/${nom}.sql sans entrée dans _journal.json : jamais appliqué par drizzle-kit migrate.`,
      );
    }
  }

  // 4. Snapshots orphelins (aucune entrée de journal ne correspond).
  const prefixesJournal = new Set(journal.map((e) => prefixeSnapshot(e.tag)));
  const snapshots = readdirSync(join(DOSSIER_DRIZZLE, "meta"))
    .filter((f) => /^\d+_snapshot\.json$/.test(f))
    .map((f) => f.split("_")[0] ?? "");
  for (const prefixe of snapshots) {
    if (!prefixesJournal.has(prefixe)) {
      erreurs.push(
        `Snapshot drizzle/meta/${prefixe}_snapshot.json sans entrée de journal.`,
      );
    }
  }

  // 5. Additif uniquement : aucune instruction destructive dans les migrations.
  for (const nom of fichiersSql) {
    const contenu = readFileSync(join(DOSSIER_DRIZZLE, `${nom}.sql`), "utf-8");
    const instructions = contenu.split("--> statement-breakpoint");
    instructions.forEach((instruction, index) => {
      const texte = instruction.trim();
      if (texte === "") return;
      for (const { motif, libelle } of MOTIFS_INTERDITS) {
        if (motif.test(texte)) {
          const extrait = texte.replace(/\s+/g, " ").slice(0, 80);
          erreurs.push(
            `drizzle/${nom}.sql (instruction ${index + 1}) : ${libelle} — « ${extrait}… ».`,
          );
        }
      }
    });
  }

  return erreurs;
}

// ---------------------------------------------------------------------------
// Phase 2 — test dynamique (base de test dédiée uniquement)
// ---------------------------------------------------------------------------

function urlAvecBase(url: URL, base: string | null): URL {
  const copie = new URL(url.href);
  copie.pathname = base === null ? "/" : `/${base}`;
  return copie;
}

function extraireBase(url: URL): string | null {
  const base = decodeURIComponent(url.pathname.replace(/^\//, ""));
  return base === "" ? null : base;
}

async function supprimerBase(
  urlMaintenance: URL,
  nomBase: string,
): Promise<void> {
  const sql = postgres(urlMaintenance.href, { max: 1 });
  try {
    await sql.unsafe(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${nomBase}' AND pid <> pg_backend_pid()`,
    );
    try {
      await sql.unsafe(`DROP DATABASE IF EXISTS "${nomBase}" WITH (FORCE)`);
    } catch {
      // Postgres < 13 : pas de WITH (FORCE), les backends viennent d'être terminés.
      await sql.unsafe(`DROP DATABASE IF EXISTS "${nomBase}"`);
    }
  } finally {
    await sql.end({ timeout: 5 });
  }
}

async function creerBase(urlMaintenance: URL, nomBase: string): Promise<void> {
  const sql = postgres(urlMaintenance.href, { max: 1 });
  try {
    await sql.unsafe(`CREATE DATABASE "${nomBase}"`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

/** Applique toutes les migrations journalisées sur la base cible et vérifie
 * l'état obtenu (compteur __drizzle_migrations + tables clés). */
async function appliquerEtVerifier(
  urlCible: URL,
  nbMigrationsAttendu: number,
  etiquette: string,
): Promise<string[]> {
  const erreurs: string[] = [];
  const sql = postgres(urlCible.href, { max: 1 });
  try {
    const db = drizzle(sql);
    await migrate(db, { migrationsFolder: DOSSIER_DRIZZLE });

    const lignes = await sql.unsafe<LigneComptage[]>(
      "SELECT count(*)::int AS n FROM __drizzle_migrations",
    );
    const appliquees = lignes[0]?.n ?? 0;
    if (appliquees !== nbMigrationsAttendu) {
      erreurs.push(
        `${etiquette} : __drizzle_migrations contient ${appliquees} entrées, attendu ${nbMigrationsAttendu}.`,
      );
    }

    const lignesTables = await sql.unsafe<LigneComptage[]>(
      "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public'",
    );
    const nbTables = lignesTables[0]?.n ?? 0;
    if (nbTables < NOMBRE_MIN_TABLES) {
      erreurs.push(
        `${etiquette} : ${nbTables} tables dans le schéma public, minimum attendu ${NOMBRE_MIN_TABLES}.`,
      );
    }

    for (const table of TABLES_ATTENDUES) {
      const lignesTable = await sql.unsafe<LigneComptage[]>(
        `SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '${table}'`,
      );
      if ((lignesTable[0]?.n ?? 0) !== 1) {
        erreurs.push(`${etiquette} : table attendue absente : « ${table} ».`);
      }
    }
  } finally {
    await sql.end({ timeout: 5 });
  }
  return erreurs;
}

async function phaseDynamique(): Promise<string[]> {
  const urlTest = process.env.DATABASE_URL_TEST;
  if (urlTest === undefined || urlTest === "") return [];

  const urlProduction = process.env.DATABASE_URL;
  if (urlTest === urlProduction) {
    return [
      "DATABASE_URL_TEST est identique à DATABASE_URL : refusé (ne jamais tester sur la base de production).",
    ];
  }

  let urlTestUrl: URL;
  try {
    urlTestUrl = new URL(urlTest);
  } catch {
    return ["DATABASE_URL_TEST n'est pas une URL valide."];
  }

  const nomBase = process.env.TEST_MIGRATION_BASE ?? "midaserp_test_migrations";
  if (!/^[A-Za-z0-9_]+$/.test(nomBase)) {
    return [
      `TEST_MIGRATION_BASE invalide : « ${nomBase} » (lettres, chiffres, _ uniquement).`,
    ];
  }
  if (!/test/i.test(nomBase)) {
    return [
      `Refus : le nom de la base cible « ${nomBase} » doit contenir « test ».`,
    ];
  }
  if (/prod/i.test(nomBase)) {
    return [
      `Refus : le nom de la base cible « ${nomBase} » ressemble à une base de production.`,
    ];
  }
  const nomBaseProduction =
    urlProduction !== undefined && urlProduction !== ""
      ? extraireBase(new URL(urlProduction))
      : null;
  if (nomBaseProduction !== null && nomBase === nomBaseProduction) {
    return [
      `Refus : la base cible « ${nomBase} » est la base de production (DATABASE_URL).`,
    ];
  }

  const journal = lireJournal();
  if (journal === null) {
    return [
      "drizzle/meta/_journal.json introuvable : test dynamique impossible.",
    ];
  }

  // La maintenance passe par la base « postgres » du même serveur : la base
  // cible est créée/supprimée sans jamais y être connecté nous-mêmes.
  const urlMaintenance = urlAvecBase(urlTestUrl, "postgres");
  const urlCible = urlAvecBase(urlTestUrl, nomBase);
  const erreurs: string[] = [];

  try {
    // Cycle 1 : application depuis zéro (base vierge).
    await supprimerBase(urlMaintenance, nomBase);
    await creerBase(urlMaintenance, nomBase);
    erreurs.push(
      ...(await appliquerEtVerifier(urlCible, journal.length, "Cycle 1")),
    );

    // Cycle 2 : rollback simulé (suppression de la base de test, équivalent
    // d'une restauration d'état antérieur) puis réapplication depuis zéro :
    // prouve que la séquence de migrations est déterministe et rejouable.
    await supprimerBase(urlMaintenance, nomBase);
    await creerBase(urlMaintenance, nomBase);
    erreurs.push(
      ...(await appliquerEtVerifier(
        urlCible,
        journal.length,
        "Cycle 2 (post-rollback)",
      )),
    );
  } catch (erreur) {
    erreurs.push(
      `Erreur pendant le test dynamique : ${erreur instanceof Error ? erreur.message : String(erreur)}`,
    );
  } finally {
    // Nettoyage best effort : la base de test ne doit jamais survivre au script.
    try {
      await supprimerBase(urlMaintenance, nomBase);
    } catch {
      // Base déjà supprimée ou serveur injoignable : rien à faire.
    }
  }
  return erreurs;
}

// ---------------------------------------------------------------------------
// Point d'entrée
// ---------------------------------------------------------------------------

async function principale(): Promise<void> {
  console.log("=== Test de migrations — T-015 (Phase 4) ===");

  const erreursStatiques = auditerStatique();
  const journal = lireJournal();
  if (erreursStatiques.length === 0) {
    console.log(
      `Audit statique : OK (${journal?.length ?? 0} migrations, journal ↔ SQL ↔ snapshots cohérents, SQL additif uniquement).`,
    );
  } else {
    console.error(
      `Audit statique : ÉCHEC (${erreursStatiques.length} problème(s))`,
    );
    for (const erreur of erreursStatiques) console.error(`  - ${erreur}`);
  }

  let erreursDynamiques: string[] = [];
  if (
    process.env.DATABASE_URL_TEST === undefined ||
    process.env.DATABASE_URL_TEST === ""
  ) {
    console.log(
      'Test dynamique : ignoré (DATABASE_URL_TEST non défini). Pour l\'activer : DATABASE_URL_TEST="postgres://user:pass@hote:5432/midaserp_test" npx tsx scripts/test-migration.ts',
    );
  } else {
    console.log(
      "Test dynamique : application des migrations sur la base de test dédiée…",
    );
    erreursDynamiques = await phaseDynamique();
    if (erreursDynamiques.length === 0) {
      console.log(
        "Test dynamique : OK (migration appliquée, rollback simulé, réapplication vérifiée, base de test supprimée).",
      );
    } else {
      console.error(
        `Test dynamique : ÉCHEC (${erreursDynamiques.length} problème(s))`,
      );
      for (const erreur of erreursDynamiques) console.error(`  - ${erreur}`);
    }
  }

  const total = erreursStatiques.length + erreursDynamiques.length;
  if (total > 0) {
    console.error(`\nÉCHEC : ${total} problème(s) détecté(s).`);
    process.exitCode = 1;
  } else {
    console.log(
      "\nSUCCÈ : toutes les vérifications de migration sont passées.",
    );
  }
}

principale().catch((erreur: unknown) => {
  console.error("Erreur inattendue :", erreur);
  process.exitCode = 1;
});
