#!/usr/bin/env tsx
/**
 * T-017 (Phase 4) — Script de tests de performance (charge, latence)
 * (voir docs/phase-4-tests-performance-plan.md).
 *
 * Deux phases :
 *  1. Audit statique (sans application ni base de données) : vérifie que les
 *     routes critiques référencées existent sur le disque et que le journal
 *     des migrations est lisible. Tourne en CI sans environnement.
 *  2. Phase dynamique (exige URL_CIBLE + TEST_PERF_CONFIRMATION=oui) :
 *     exécute les scénarios P-001…P-004 contre une instance de test, mesure
 *     latence (P50/P95/P99), débit (req/s) et stabilité, puis produit un
 *     rapport. P-004 exige en plus DATABASE_URL_TEST (base de test dédiée,
 *     mêmes garde-fous que scripts/test-integration.ts). Jamais de production :
 *     toute URL dont l'hôte contient « prod » est refusée.
 *
 * Usage :
 *   npx tsx scripts/test-performance.ts
 *   URL_CIBLE="http://localhost:3000" TEST_PERF_CONFIRMATION=oui npx tsx scripts/test-performance.ts
 *
 * Variables :
 *   URL_CIBLE                 URL de base de l'application à charger
 *                             (requis pour la phase dynamique).
 *   TEST_PERF_CONFIRMATION    Doit valoir « oui » (garde-fou anti-production).
 *   TEST_PERF_ROUTES          Routes à charger, séparées par des virgules
 *                             (défaut « /api/store/modules »).
 *   TEST_PERF_DUREE_P001_S    Durée de P-001 en secondes (défaut 300).
 *   TEST_PERF_RATE_P001       Débit cible de P-001 en req/s (défaut 100).
 *   TEST_PERF_DUREE_P002_S    Durée de P-002 en secondes (défaut 30).
 *   TEST_PERF_RATE_P002       Débit cible de P-002 en req/s (défaut 500).
 *   TEST_PERF_REQUETES_P003   Requêtes de P-003 (défaut 10000).
 *   DATABASE_URL_TEST         URL du serveur Postgres de test (requis pour
 *                             P-004 ; la base cible est créée puis détruite).
 *   TEST_PERF_BASE            Nom de la base de test cible pour P-004
 *                             (défaut « midaserp_test_performance »).
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const RACINE = dirname(dirname(fileURLToPath(import.meta.url)));
const DOSSIER_DRIZZLE = join(RACINE, "drizzle");
const CHEMIN_JOURNAL = join(DOSSIER_DRIZZLE, "meta", "_journal.json");

// ---------------------------------------------------------------------------
// Métriques cibles (docs/phase-4-tests-performance-plan.md)
// ---------------------------------------------------------------------------

/** Latence P95 cible (ms) pour les routes critiques. */
const LATENCE_P95_CIBLE_MS = 200;
/** Débit nominal cible (req/s), scénario P-001. */
const DEBIT_CIBLE_REQ_S = 100;
/** Nombre de requêtes du test de stabilité (P-003). */
const STABILITE_REQUETES = 10_000;
/** Tolérance de débit « soutenu sans dégradation » (5 % sous la cible). */
const TOLERANCE_DEBIT = 0.95;
/** Timeout par requête (ms) : au-delà, la requête compte comme erreur. */
const TIMEOUT_REQUETE_MS = 10_000;

/** Routes critiques par défaut (catalogue public du store). */
const ROUTES_DEFAUT = ["/api/store/modules"];

/** Routes vérifiées par l'audit statique. */
const ROUTES_CRITIQUES = [
  "src/app/api/store/modules/route.ts",
  "src/app/api/store/commandes/route.ts",
];

type Scenario = {
  id: string;
  titre: string;
  /** Description lue dans le rapport. */
  description: string;
};

/** Scénarios de performance (docs/phase-4-tests-performance-plan.md). */
const SCENARIOS: Scenario[] = [
  {
    id: "P-001",
    titre: "Charge soutenance",
    description: "Débit nominal soutenu (100 req/s par défaut) pendant 5 min.",
  },
  {
    id: "P-002",
    titre: "Pic de charge",
    description: "Rafale à 500 req/s pendant 30 s.",
  },
  {
    id: "P-003",
    titre: "Test de stabilité",
    description: "10 000 requêtes séquentielles, 0 erreur tolérée.",
  },
  {
    id: "P-004",
    titre: "Migration sous charge",
    description:
      "Migration Drizzle appliquée pendant une charge nominale courte.",
  },
];

// ---------------------------------------------------------------------------
// Helpers : latence, débit, requêtes
// ---------------------------------------------------------------------------

type Mesure = {
  latenceMs: number;
  /** Code HTTP reçu, null si erreur réseau/timeout. */
  statut: number | null;
  erreur: string | null;
};

type ResultatCharge = {
  requetes: number;
  /** Erreurs 5xx, timeout et erreurs réseau. */
  erreurs: number;
  /** Réponses 4xx (refus RBAC, 404 volontaires…) — rapportées, pas comptées. */
  refus4xx: number;
  latencesMs: number[];
  dureeReelleMs: number;
};

/** Percentile (p en %) d'un tableau de latences en ms. */
function percentile(latencesMs: number[], p: number): number {
  if (latencesMs.length === 0) return 0;
  const triees = [...latencesMs].sort((a, b) => a - b);
  const index = Math.max(
    0,
    Math.min(triees.length - 1, Math.ceil((p / 100) * triees.length) - 1),
  );
  return triees[index] as number;
}

/** Débit mesuré (req/s) à partir du nombre de requêtes et de la durée. */
function mesurerDebit(requetes: number, dureeMs: number): number {
  if (dureeMs <= 0) return 0;
  return (requetes / dureeMs) * 1000;
}

async function sleep(ms: number): Promise<void> {
  if (ms > 0) await new Promise((resoudre) => setTimeout(resoudre, ms));
}

/** Exécute une requête GET et mesure sa latence. Toute anomalie = erreur. */
async function executerRequete(url: string): Promise<Mesure> {
  const depart = performance.now();
  try {
    const reponse = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_REQUETE_MS),
      headers: { accept: "application/json" },
    });
    // On consomme le corps pour mesurer la latence complète.
    await reponse.arrayBuffer();
    return {
      latenceMs: performance.now() - depart,
      statut: reponse.status,
      erreur: null,
    };
  } catch (erreur) {
    return {
      latenceMs: performance.now() - depart,
      statut: null,
      erreur: erreur instanceof Error ? erreur.message : String(erreur),
    };
  }
}

function enregistrer(resultat: ResultatCharge, mesure: Mesure): void {
  resultat.requetes += 1;
  resultat.latencesMs.push(mesure.latenceMs);
  if (
    mesure.erreur !== null ||
    (mesure.statut !== null && mesure.statut >= 500)
  ) {
    resultat.erreurs += 1;
  } else if (mesure.statut !== null && mesure.statut >= 400) {
    resultat.refus4xx += 1;
  }
}

type ParametresCharge = {
  urlCible: string;
  routes: string[];
  dureeMs: number;
  debitCible: number;
  concurrence: number;
};

/**
 * Génère une charge bornée dans le temps : `concurrence` workers émettent des
 * requêtes en respectant (approximativement) `debitCible` req/s au total.
 */
async function genererCharge(
  urlCible: string,
  parametres: Omit<ParametresCharge, "urlCible">,
): Promise<ResultatCharge> {
  const resultat: ResultatCharge = {
    requetes: 0,
    erreurs: 0,
    refus4xx: 0,
    latencesMs: [],
    dureeReelleMs: 0,
  };
  const debut = Date.now();
  const fin = debut + parametres.dureeMs;
  const arret = { valeur: false };

  const worker = async (identifiant: number): Promise<void> => {
    // Intervalle par worker pour approcher le débit cible au total.
    const intervalleMs =
      (1000 * parametres.concurrence) / Math.max(1, parametres.debitCible);
    let compteur = identifiant;
    while (!arret.valeur && Date.now() < fin) {
      const departIteration = Date.now();
      const route =
        parametres.routes[compteur % parametres.routes.length] ??
        parametres.routes[0] ??
        "/";
      const mesure = await executerRequete(`${urlCible}${route}`);
      enregistrer(resultat, mesure);
      compteur += parametres.concurrence;
      const restant = intervalleMs - (Date.now() - departIteration);
      if (restant > 0) await sleep(restant);
    }
  };

  const workers: Promise<void>[] = [];
  for (let i = 0; i < parametres.concurrence; i += 1) {
    workers.push(worker(i));
  }
  await Promise.all(workers);
  arret.valeur = true;
  resultat.dureeReelleMs = Date.now() - debut;
  return resultat;
}

/** Charge séquentielle (concurrence 1) d'un nombre fixe de requêtes. */
async function genererChargeSequentialle(
  urlCible: string,
  routes: string[],
  nombreRequetes: number,
): Promise<ResultatCharge> {
  const resultat: ResultatCharge = {
    requetes: 0,
    erreurs: 0,
    refus4xx: 0,
    latencesMs: [],
    dureeReelleMs: 0,
  };
  const debut = Date.now();
  for (let i = 0; i < nombreRequetes; i += 1) {
    const route = routes[i % routes.length] ?? "/";
    enregistrer(resultat, await executerRequete(`${urlCible}${route}`));
  }
  resultat.dureeReelleMs = Date.now() - debut;
  return resultat;
}

// ---------------------------------------------------------------------------
// Phase 1 — audit statique (sans application ni base de données)
// ---------------------------------------------------------------------------

function auditerStatique(): string[] {
  const erreurs: string[] = [];
  for (const route of ROUTES_CRITIQUES) {
    if (!existsSync(join(RACINE, route))) {
      erreurs.push(`Route critique introuvable : ${route}.`);
    }
  }
  if (!existsSync(CHEMIN_JOURNAL)) {
    erreurs.push("drizzle/meta/_journal.json introuvable : P-004 impossible.");
  }
  for (const scenario of SCENARIOS) {
    if (scenario.id === "" || scenario.titre === "") {
      erreurs.push(`Scénario mal déclaré : ${JSON.stringify(scenario)}.`);
    }
  }
  return erreurs;
}

// ---------------------------------------------------------------------------
// Phase 2 — helpers base de test (mêmes garde-fous que test-integration.ts)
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

/** Nombre d'entrées du journal des migrations (null si illisible). */
function compterMigrationsJournal(): number | null {
  if (!existsSync(CHEMIN_JOURNAL)) return null;
  try {
    const brut: unknown = JSON.parse(readFileSync(CHEMIN_JOURNAL, "utf-8"));
    if (typeof brut !== "object" || brut === null) return null;
    const entrees = (brut as { entries?: unknown }).entries;
    if (!Array.isArray(entrees)) return null;
    return entrees.length;
  } catch {
    return null;
  }
}

/** Valide la configuration de la base de test ; retourne la liste d'erreurs. */
function validerBaseTest(urlTest: string, nomBase: string): string[] {
  const erreurs: string[] = [];
  const urlProduction = process.env.DATABASE_URL;
  if (urlTest === urlProduction) {
    erreurs.push(
      "DATABASE_URL_TEST est identique à DATABASE_URL : refusé (ne jamais tester sur la base de production).",
    );
  }
  try {
    new URL(urlTest);
  } catch {
    return ["DATABASE_URL_TEST n'est pas une URL valide."];
  }
  if (!/^[A-Za-z0-9_]+$/.test(nomBase)) {
    erreurs.push(
      `TEST_PERF_BASE invalide : « ${nomBase} » (lettres, chiffres, _ uniquement).`,
    );
  }
  if (!/test/i.test(nomBase)) {
    erreurs.push(
      `Refus : le nom de la base cible « ${nomBase} » doit contenir « test ».`,
    );
  }
  if (/prod/i.test(nomBase)) {
    erreurs.push(
      `Refus : le nom de la base cible « ${nomBase} » ressemble à une base de production.`,
    );
  }
  const nomBaseProduction =
    urlProduction !== undefined && urlProduction !== ""
      ? extraireBase(new URL(urlProduction))
      : null;
  if (nomBaseProduction !== null && nomBase === nomBaseProduction) {
    erreurs.push(
      `Refus : la base cible « ${nomBase} » est la base de production (DATABASE_URL).`,
    );
  }
  return erreurs;
}

// ---------------------------------------------------------------------------
// Phase 2 — scénarios P-001…P-004
// ---------------------------------------------------------------------------

type RapportScenario = {
  id: string;
  titre: string;
  conforme: boolean;
  lignes: string[];
};

function lireEntierPositif(nom: string, defaut: number): number {
  const brut = process.env[nom];
  if (brut === undefined || brut === "") return defaut;
  const valeur = Number.parseInt(brut, 10);
  return Number.isFinite(valeur) && valeur > 0 ? valeur : defaut;
}

function formaterLignes(
  id: string,
  titre: string,
  resultat: ResultatCharge,
  debitCible: number | null,
): string[] {
  const debit = mesurerDebit(resultat.requetes, resultat.dureeReelleMs);
  const lignes = [
    `${id} (${titre})`,
    `  Requêtes : ${resultat.requetes} en ${Math.round(resultat.dureeReelleMs / 1000)} s`,
    `  Débit    : ${debit.toFixed(1)} req/s${debitCible !== null ? ` (cible : ${debitCible} req/s)` : ""}`,
    `  Latence  : P50 ${percentile(resultat.latencesMs, 50).toFixed(0)} ms · P95 ${percentile(resultat.latencesMs, 95).toFixed(0)} ms · P99 ${percentile(resultat.latencesMs, 99).toFixed(0)} ms`,
    `  Erreurs  : ${resultat.erreurs} (5xx/timeout) · ${resultat.refus4xx} refus 4xx`,
  ];
  return lignes;
}

/** P-001 — Charge soutenance : débit nominal pendant la durée configurée. */
async function scenarioP001(
  urlCible: string,
  routes: string[],
): Promise<RapportScenario> {
  const dureeMs = lireEntierPositif("TEST_PERF_DUREE_P001_S", 300) * 1000;
  const debitCible = lireEntierPositif(
    "TEST_PERF_RATE_P001",
    DEBIT_CIBLE_REQ_S,
  );
  const resultat = await genererCharge(urlCible, {
    routes,
    dureeMs,
    debitCible,
    concurrence: 20,
  });
  const p95 = percentile(resultat.latencesMs, 95);
  const debit = mesurerDebit(resultat.requetes, resultat.dureeReelleMs);
  const conforme =
    p95 < LATENCE_P95_CIBLE_MS &&
    resultat.erreurs === 0 &&
    debit >= debitCible * TOLERANCE_DEBIT;
  return {
    id: "P-001",
    titre: "Charge soutenance",
    conforme,
    lignes: [
      ...formaterLignes("P-001", "Charge soutenance", resultat, debitCible),
      `  Verdict  : ${conforme ? "CONFORME" : "NON CONFORME"} (P95 < ${LATENCE_P95_CIBLE_MS} ms, 0 erreur, débit ≥ ${Math.round(debitCible * TOLERANCE_DEBIT * 100) / 100} req/s)`,
    ],
  };
}

/** P-002 — Pic de charge : rafale à débit élevé pendant une durée courte. */
async function scenarioP002(
  urlCible: string,
  routes: string[],
): Promise<RapportScenario> {
  const dureeMs = lireEntierPositif("TEST_PERF_DUREE_P002_S", 30) * 1000;
  const debitCible = lireEntierPositif("TEST_PERF_RATE_P002", 500);
  const resultat = await genererCharge(urlCible, {
    routes,
    dureeMs,
    debitCible,
    concurrence: 50,
  });
  const p95 = percentile(resultat.latencesMs, 95);
  const debit = mesurerDebit(resultat.requetes, resultat.dureeReelleMs);
  const conforme =
    p95 < LATENCE_P95_CIBLE_MS &&
    resultat.erreurs === 0 &&
    debit >= debitCible * TOLERANCE_DEBIT;
  return {
    id: "P-002",
    titre: "Pic de charge",
    conforme,
    lignes: [
      ...formaterLignes("P-002", "Pic de charge", resultat, debitCible),
      `  Verdict  : ${conforme ? "CONFORME" : "NON CONFORME"} (P95 < ${LATENCE_P95_CIBLE_MS} ms, 0 erreur, débit ≥ ${Math.round(debitCible * TOLERANCE_DEBIT * 100) / 100} req/s)`,
    ],
  };
}

/** P-003 — Stabilité : requêtes séquentielles, 0 erreur tolérée. */
async function scenarioP003(
  urlCible: string,
  routes: string[],
): Promise<RapportScenario> {
  const nombreRequetes = lireEntierPositif(
    "TEST_PERF_REQUETES_P003",
    STABILITE_REQUETES,
  );
  const resultat = await genererChargeSequentialle(
    urlCible,
    routes,
    nombreRequetes,
  );
  const conforme = resultat.erreurs === 0;
  return {
    id: "P-003",
    titre: "Test de stabilité",
    conforme,
    lignes: [
      ...formaterLignes("P-003", "Test de stabilité", resultat, null),
      `  Verdict  : ${conforme ? "CONFORME" : "NON CONFORME"} (0 erreur sur ${nombreRequetes} requêtes)`,
    ],
  };
}

/**
 * P-004 — Migration sous charge : applique les migrations Drizzle sur une base
 * de test dédiée pendant une charge nominale courte contre l'application.
 * Retourne null si DATABASE_URL_TEST n'est pas défini (scénario ignoré).
 */
async function scenarioP004(
  urlCible: string,
  routes: string[],
): Promise<RapportScenario | null> {
  const urlTest = process.env.DATABASE_URL_TEST;
  if (urlTest === undefined || urlTest === "") return null;

  const nomBase = process.env.TEST_PERF_BASE ?? "midaserp_test_performance";
  const erreursConfig = validerBaseTest(urlTest, nomBase);
  if (erreursConfig.length > 0) {
    return {
      id: "P-004",
      titre: "Migration sous charge",
      conforme: false,
      lignes: [...erreursConfig.map((e) => `  - ${e}`)],
    };
  }

  const nbMigrationsAttendu = compterMigrationsJournal();
  if (nbMigrationsAttendu === null) {
    return {
      id: "P-004",
      titre: "Migration sous charge",
      conforme: false,
      lignes: ["drizzle/meta/_journal.json introuvable ou illisible."],
    };
  }

  const urlMaintenance = urlAvecBase(new URL(urlTest), "postgres");
  const urlBaseTest = urlAvecBase(new URL(urlTest), nomBase);
  let charge: ResultatCharge | null = null;
  let migrationsAppliquees = -1;
  let erreurMigration: string | null = null;

  try {
    await supprimerBase(urlMaintenance, nomBase);
    await creerBase(urlMaintenance, nomBase);

    // Charge nominale courte (10 s à 50 req/s) pendant laquelle la migration
    // est appliquée à mi-parcours.
    const promesseCharge = genererCharge(urlCible, {
      routes,
      dureeMs: 10_000,
      debitCible: 50,
      concurrence: 10,
    });
    await sleep(2_000);
    try {
      const sql = postgres(urlBaseTest.href, { max: 1 });
      try {
        await migrate(drizzle(sql), { migrationsFolder: DOSSIER_DRIZZLE });
      } finally {
        await sql.end({ timeout: 5 });
      }
    } catch (erreur) {
      erreurMigration =
        erreur instanceof Error ? erreur.message : String(erreur);
    }
    charge = await promesseCharge;

    const sql = postgres(urlBaseTest.href, { max: 1 });
    try {
      const lignes = await sql.unsafe<{ n: number }[]>(
        "SELECT count(*)::int AS n FROM __drizzle_migrations",
      );
      migrationsAppliquees = lignes[0]?.n ?? 0;
    } finally {
      await sql.end({ timeout: 5 });
    }
  } catch (erreur) {
    return {
      id: "P-004",
      titre: "Migration sous charge",
      conforme: false,
      lignes: [
        `Erreur pendant le scénario : ${erreur instanceof Error ? erreur.message : String(erreur)}`,
      ],
    };
  } finally {
    try {
      await supprimerBase(urlMaintenance, nomBase);
    } catch {
      // Base déjà supprimée ou serveur injoignable : rien à faire.
    }
  }

  if (charge === null) {
    return {
      id: "P-004",
      titre: "Migration sous charge",
      conforme: false,
      lignes: ["Aucune mesure de charge disponible."],
    };
  }

  const conforme =
    erreurMigration === null &&
    migrationsAppliquees === nbMigrationsAttendu &&
    charge.erreurs === 0;
  return {
    id: "P-004",
    titre: "Migration sous charge",
    conforme,
    lignes: [
      ...formaterLignes("P-004", "Migration sous charge", charge, 50),
      `  Migrations : ${migrationsAppliquees}/${nbMigrationsAttendu} appliquées${erreurMigration !== null ? ` (erreur : ${erreurMigration})` : ""}`,
      `  Verdict    : ${conforme ? "CONFORME" : "NON CONFORME"} (migration propre, 0 erreur 5xx pendant la charge)`,
    ],
  };
}

// ---------------------------------------------------------------------------
// Phase 2 — garde-fous URL_CIBLE et orchestration
// ---------------------------------------------------------------------------

function validerUrlCible(): { url: URL | null; erreurs: string[] } {
  const brut = process.env.URL_CIBLE;
  if (brut === undefined || brut === "") {
    return { url: null, erreurs: [] };
  }
  const erreurs: string[] = [];
  let url: URL;
  try {
    url = new URL(brut);
  } catch {
    return { url: null, erreurs: ["URL_CIBLE n'est pas une URL valide."] };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    erreurs.push("URL_CIBLE doit être http:// ou https://.");
  }
  if (/prod/i.test(url.hostname)) {
    erreurs.push(
      `Refus : l'hôte « ${url.hostname} » ressemble à un environnement de production.`,
    );
  }
  if (process.env.TEST_PERF_CONFIRMATION !== "oui") {
    erreurs.push(
      "Refus : TEST_PERF_CONFIRMATION=oui est requis (garde-fou anti-production).",
    );
  }
  return { url: erreurs.length === 0 ? url : null, erreurs };
}

async function phaseDynamique(): Promise<RapportScenario[]> {
  const { url, erreurs } = validerUrlCible();
  if (erreurs.length > 0) {
    for (const erreur of erreurs) console.error(`  - ${erreur}`);
    return [];
  }
  if (url === null) {
    console.log(
      'Phase dynamique : ignorée (URL_CIBLE non défini). Pour l\'activer : URL_CIBLE="http://localhost:3000" TEST_PERF_CONFIRMATION=oui npx tsx scripts/test-performance.ts',
    );
    return [];
  }

  const urlCible = url.href.replace(/\/$/, "");
  const routes = (process.env.TEST_PERF_ROUTES ?? ROUTES_DEFAUT.join(","))
    .split(",")
    .map((r) => r.trim())
    .filter((r) => r !== "");
  if (routes.length === 0) {
    console.error("TEST_PERF_ROUTES ne contient aucune route valide.");
    return [];
  }

  const rapports: RapportScenario[] = [];
  rapports.push(await scenarioP001(urlCible, routes));
  rapports.push(await scenarioP002(urlCible, routes));
  rapports.push(await scenarioP003(urlCible, routes));
  const p004 = await scenarioP004(urlCible, routes);
  if (p004 === null) {
    console.log("P-004 : ignoré (DATABASE_URL_TEST non défini).");
  } else {
    rapports.push(p004);
  }
  return rapports;
}

// ---------------------------------------------------------------------------
// Point d'entrée
// ---------------------------------------------------------------------------

async function principale(): Promise<void> {
  console.log("=== Tests de performance — T-017 (Phase 4) ===");

  const erreursStatiques = auditerStatique();
  if (erreursStatiques.length === 0) {
    console.log(
      `Audit statique : OK (${SCENARIOS.length} scénarios déclarés, routes critiques présentes).`,
    );
  } else {
    console.error(
      `Audit statique : ÉCHEC (${erreursStatiques.length} problème(s))`,
    );
    for (const erreur of erreursStatiques) console.error(`  - ${erreur}`);
  }

  let rapports: RapportScenario[] = [];
  try {
    rapports = await phaseDynamique();
  } catch (erreur) {
    console.error(
      `Erreur pendant la phase dynamique : ${erreur instanceof Error ? erreur.message : String(erreur)}`,
    );
  }

  if (rapports.length > 0) {
    console.log("\n--- Rapport de performance ---");
    for (const rapport of rapports) {
      for (const ligne of rapport.lignes) console.log(ligne);
      console.log("");
    }
    const nonConformes = rapports.filter((r) => !r.conforme);
    if (nonConformes.length > 0) {
      console.error(
        `ÉCHEC : ${nonConformes.length} scénario(s) non conforme(s) : ${nonConformes.map((r) => r.id).join(", ")}.`,
      );
      process.exitCode = 1;
    } else {
      console.log(
        `SUCCÈ : tous les scénarios exécutés sont conformes (${rapports.length}/${SCENARIOS.length} ; les autres sont ignorés faute de configuration).`,
      );
    }
  }

  if (erreursStatiques.length > 0) process.exitCode = 1;
}

principale().catch((erreur: unknown) => {
  console.error("Erreur inattendue :", erreur);
  process.exitCode = 1;
});
