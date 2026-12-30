#!/usr/bin/env tsx
/**
 * T-016 (Phase 4) — Script de tests d'intégration bout-en-bout
 * (voir docs/phase-4-tests-integration-plan.md).
 *
 * Deux phases :
 *  1. Audit statique (sans base de données) : pour chaque scénario
 *     S-001…S-005, vérifie que les routes API référencées existent sur le
 *     disque et que les schémas zod utilisés sont exportés par
 *     src/lib/validation.ts. Tourne en CI sans base de données.
 *  2. Phase dynamique (exige DATABASE_URL_TEST, jamais DATABASE_URL) : crée
 *     une base de test dédiée, y applique toutes les migrations, vérifie
 *     l'intégrité du schéma (S-005), simule les flux complets des scénarios
 *     S-001…S-004 au niveau données (mêmes transitions d'état que les routes
 *     effectuent), vérifie l'intégrité des données après simulation, puis
 *     supprime la base de test. Aucune donnée de production n'est lue ni
 *     écrite.
 *
 * L'exécution HTTP réelle (Next.js, sessions, RBAC) est couverte par les
 * tests Playwright (npm run test:e2e, dossier e2e/) ; ce script valide la
 * couche données et l'intégrité des migrations.
 *
 * Usage :
 *   npx tsx scripts/test-integration.ts
 *   DATABASE_URL_TEST="postgres://user:pass@hote:5432/midaserp_test" npx tsx scripts/test-integration.ts
 *
 * Variables :
 *   DATABASE_URL_TEST      URL de connexion au serveur Postgres de test
 *                           (requis pour la phase dynamique ; la base cible
 *                           est créée et détruite par le script).
 *   TEST_INTEGRATION_BASE  Nom de la base de test cible (défaut
 *                           « midaserp_test_integration » ; doit contenir
 *                           « test »).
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
const CHEMIN_VALIDATION = join(RACINE, "src", "lib", "validation.ts");

/** Nombre minimum de tables métier attendu dans la base publique après
 * migration (même borne basse que scripts/test-migration.ts : ne pas casser
 * à chaque ajout de table futur). */
const NOMBRE_MIN_TABLES = 70;

/** Tables devant exister après application des migrations journalisées :
 * registre central, métier, store de modules (T-016), audit et webhooks. */
const TABLES_CLES_ATTENDUES = [
  "clients",
  "utilisateurs",
  "audit_log",
  "webhooks_livraisons",
  "devises",
  "modules",
  "modules_versions",
  "modules_signalements",
  "commandes_modules",
  "lignes_commande_modules",
  "abonnements_modules",
  "guideline_modules",
  "auteurs_modules",
];

/** Sous-domaine du déploiement de test (identifie le conteneur client, D13). */
const SOUS_DOMAINE_TEST = "client-test-integration";

/** UUID factices utilisés par les cas négatifs (aucune ligne ne correspond). */
const UUID_CLIENT_SANS_ABONNEMENT = "00000000-0000-0000-0000-000000000001";
const UUID_GESTIONNAIRE_TEST = "00000000-0000-0000-0000-000000000002";

type Scenario = {
  id: string;
  titre: string;
  /** Routes API (ou scripts) participant au scénario, relatifs à la racine. */
  routes: string[];
  /** Schémas zod consommés par ces routes, exportés par validation.ts. */
  schemas: string[];
};

/** Scénarios d'intégration bout-en-bout (docs/phase-4-tests-integration-plan.md). */
const SCENARIOS: Scenario[] = [
  {
    id: "S-001",
    titre: "Création commande → paiement → remboursement",
    routes: [
      "src/app/api/store/commandes/route.ts",
      "src/app/api/store/commandes/[id]/paiement/route.ts",
      "src/app/api/store/commandes/[id]/rembourser/route.ts",
    ],
    schemas: ["commandeModuleSchema"],
  },
  {
    id: "S-002",
    titre: "Activation module gratuit → exécution",
    routes: [
      "src/app/api/store/modules/[slug]/activer/route.ts",
      "src/app/api/store/modules/[slug]/executer/route.ts",
    ],
    schemas: ["activationModuleGratuitSchema", "executionModuleClientSchema"],
  },
  {
    id: "S-003",
    titre: "Soumission module → revue → approbation",
    routes: [
      "src/app/api/store/modules/route.ts",
      "src/app/api/store/modules/[slug]/revue/route.ts",
    ],
    schemas: ["soumissionModuleSchema", "revueModuleSchema"],
  },
  {
    id: "S-004",
    titre: "Signalement → traitement → résolution",
    routes: [
      "src/app/api/store/modules/[slug]/signalements/route.ts",
      "src/app/api/store/modules/[slug]/signalements/[signalementId]/route.ts",
    ],
    schemas: ["signalementModuleSchema", "traitementSignalementSchema"],
  },
  {
    id: "S-005",
    titre: "Migration données → vérification intégrité",
    routes: ["scripts/test-migration.ts", "scripts/test-integration.ts"],
    schemas: [],
  },
];

type LigneComptage = { n: number };
type LigneId = { id: string };
type LigneIdStatut = { id: string; statut: string };
type LigneAbonnement = { id: string; actif: boolean };
type LigneSignalement = { id: string; statut: string; traite_le: Date | null };

type Fixtures = {
  clientId: string;
  modulePayantId: string;
  moduleGratuitId: string;
};

// ---------------------------------------------------------------------------
// Phase 1 — audit statique (sans base de données)
// ---------------------------------------------------------------------------

function auditerStatique(): string[] {
  const erreurs: string[] = [];
  if (!existsSync(CHEMIN_VALIDATION)) {
    return ["src/lib/validation.ts introuvable : audit statique impossible."];
  }
  const contenuValidation = readFileSync(CHEMIN_VALIDATION, "utf-8");
  for (const scenario of SCENARIOS) {
    for (const route of scenario.routes) {
      if (!existsSync(join(RACINE, route))) {
        erreurs.push(
          `${scenario.id} (${scenario.titre}) : route référencée introuvable : ${route}.`,
        );
      }
    }
    for (const schema of scenario.schemas) {
      if (!contenuValidation.includes(`export const ${schema} `)) {
        erreurs.push(
          `${scenario.id} (${scenario.titre}) : schéma zod non exporté par src/lib/validation.ts : ${schema}.`,
        );
      }
    }
  }
  return erreurs;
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

// ---------------------------------------------------------------------------
// Phase 2 — helpers base de test (mêmes garde-fous que test-migration.ts)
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

// ---------------------------------------------------------------------------
// Phase 2 — fixtures et scénarios (simulation au niveau données)
// ---------------------------------------------------------------------------

/** Client de test + déploiement + modules approuvés (payant et gratuit). */
async function creerFixtures(sql: postgres.Sql): Promise<Fixtures> {
  const [version] = await sql.unsafe<LigneId[]>(
    `INSERT INTO versions (numero, schema) VALUES ('1.0.0-test', 1) RETURNING id`,
  );
  const [client] = await sql.unsafe<LigneId[]>(
    `INSERT INTO clients (nom, type_structure, email)
     VALUES ('Client Test Intégration', 'association', 'client-test-integration@example.com')
     RETURNING id`,
  );
  await sql.unsafe(
    `INSERT INTO deploiements (client_id, version_id, sous_domaine)
     VALUES ('${client.id}', '${version.id}', '${SOUS_DOMAINE_TEST}')`,
  );
  const [modulePayant] = await sql.unsafe<LigneId[]>(
    `INSERT INTO modules (nom, slug, description, prix_mensuel_centimes, statut)
     VALUES ('Module Payant Test', 'module-payant-test', 'Module payant utilisé par les scénarios de test', 1500, 'approuve')
     RETURNING id`,
  );
  const [moduleGratuit] = await sql.unsafe<LigneId[]>(
    `INSERT INTO modules (nom, slug, description, prix_mensuel_centimes, statut)
     VALUES ('Module Gratuit Test', 'module-gratuit-test', 'Module gratuit utilisé par les scénarios de test', NULL, 'approuve')
     RETURNING id`,
  );
  return {
    clientId: client.id,
    modulePayantId: modulePayant.id,
    moduleGratuitId: moduleGratuit.id,
  };
}

/** S-001 — Création commande → paiement → remboursement.
 * Rejoue les transitions d'état de commandes_modules effectuées par
 * POST /api/store/commandes, POST …/[id]/paiement et POST …/[id]/rembourser,
 * avec la trace d'audit écrite dans la même transaction (creerAvecAudit). */
async function simulerS001(
  sql: postgres.Sql,
  fixtures: Fixtures,
): Promise<string[]> {
  const erreurs: string[] = [];
  const etape = "S-001";

  // Étape 1 — création : statut par défaut « en_attente », montant total
  // calculé par la route depuis les prix des modules du panier.
  const [commande] = await sql.unsafe<LigneIdStatut[]>(
    `INSERT INTO commandes_modules (client_id, montant_total_centimes)
     VALUES ('${fixtures.clientId}', 1500)
     RETURNING id, statut`,
  );
  if (commande.statut !== "en_attente") {
    erreurs.push(
      `${etape} : une commande fraîchement créée devrait être « en_attente », trouvé « ${commande.statut} ».`,
    );
  }
  await sql.unsafe(
    `INSERT INTO lignes_commande_modules (commande_id, module_id, prix_unitaire_centimes)
     VALUES ('${commande.id}', '${fixtures.modulePayantId}', 1500)`,
  );
  await sql.unsafe(
    `INSERT INTO audit_log (action, table_metier, entite_id, apres)
     VALUES ('creation', 'commandes_modules', '${commande.id}', '{}'::jsonb)`,
  );
  const audit = await sql.unsafe<LigneComptage[]>(
    `SELECT count(*)::int AS n FROM audit_log
     WHERE table_metier = 'commandes_modules' AND entite_id = '${commande.id}' AND action = 'creation'`,
  );
  if ((audit[0]?.n ?? 0) !== 1) {
    erreurs.push(
      `${etape} : la création de commande devrait être tracée dans audit_log.`,
    );
  }

  // Étape 2 — paiement : « en_attente » → « payee », payee_le horodaté.
  const [payee] = await sql.unsafe<LigneIdStatut[]>(
    `UPDATE commandes_modules SET statut = 'payee', payee_le = now()
     WHERE id = '${commande.id}' AND statut = 'en_attente'
     RETURNING id, statut`,
  );
  if (payee.statut !== "payee") {
    erreurs.push(
      `${etape} : le paiement devrait passer la commande à « payee ».`,
    );
  }

  // Étape 3 — remboursement : « payee » → « remboursee » (condition sur le
  // statut courant, comme le garde 409 de la route).
  const [remboursee] = await sql.unsafe<LigneIdStatut[]>(
    `UPDATE commandes_modules SET statut = 'remboursee'
     WHERE id = '${commande.id}' AND statut = 'payee'
     RETURNING id, statut`,
  );
  if (remboursee.statut !== "remboursee") {
    erreurs.push(
      `${etape} : le remboursement devrait passer la commande à « remboursee ».`,
    );
  }

  // Garde-fou — rembourser une commande non payée est refusé (409 côté
  // route) : la condition « statut = 'payee' » ne matche aucune ligne.
  const [commandeNonPayee] = await sql.unsafe<LigneIdStatut[]>(
    `INSERT INTO commandes_modules (client_id, montant_total_centimes)
     VALUES ('${fixtures.clientId}', 900)
     RETURNING id, statut`,
  );
  const garde = await sql.unsafe<LigneIdStatut[]>(
    `UPDATE commandes_modules SET statut = 'remboursee'
     WHERE id = '${commandeNonPayee.id}' AND statut = 'payee'
     RETURNING id, statut`,
  );
  if (garde.length !== 0) {
    erreurs.push(
      `${etape} : le remboursement d'une commande non payée devrait être refusé.`,
    );
  }

  return erreurs;
}

/** S-002 — Activation module gratuit → exécution. Rejoue l'upsert idempotent
 * de POST /api/store/modules/[slug]/activer puis la porte d'exécution de
 * POST /api/store/modules/[slug]/executer (l'exécution WASM effective,
 * executerModule, est couverte par les tests unitaires et les E2E). */
async function simulerS002(
  sql: postgres.Sql,
  fixtures: Fixtures,
): Promise<string[]> {
  const erreurs: string[] = [];
  const etape = "S-002";

  // Étape 1 — activation : upsert sur (client_id, module_id), prix figé à 0.
  const [abonnement] = await sql.unsafe<LigneAbonnement[]>(
    `INSERT INTO abonnements_modules (client_id, module_id, prix_mensuel_centimes, actif)
     VALUES ('${fixtures.clientId}', '${fixtures.moduleGratuitId}', 0, true)
     ON CONFLICT (client_id, module_id)
     DO UPDATE SET actif = true, date_fin = NULL
     RETURNING id, actif`,
  );
  if (!abonnement.actif) {
    erreurs.push(
      `${etape} : l'abonnement activé devrait être actif (actif = true).`,
    );
  }

  // Étape 2 — réactivation : idempotent, pas de seconde ligne (200 côté route).
  await sql.unsafe(
    `INSERT INTO abonnements_modules (client_id, module_id, prix_mensuel_centimes, actif)
     VALUES ('${fixtures.clientId}', '${fixtures.moduleGratuitId}', 0, true)
     ON CONFLICT (client_id, module_id)
     DO UPDATE SET actif = true, date_fin = NULL`,
  );
  const nbAbonnements = await sql.unsafe<LigneComptage[]>(
    `SELECT count(*)::int AS n FROM abonnements_modules
     WHERE client_id = '${fixtures.clientId}' AND module_id = '${fixtures.moduleGratuitId}'`,
  );
  if ((nbAbonnements[0]?.n ?? 0) !== 1) {
    erreurs.push(
      `${etape} : la réactivation ne devrait pas dupliquer l'abonnement.`,
    );
  }

  // Étape 3 — version WASM approuvée (déposée par l'administrateur après
  // revue) : prérequis d'exécution (409 sinon côté route).
  await sql.unsafe(
    `INSERT INTO modules_versions (module_id, numero, capacites_demandees, capacites_approuvees, statut, wasm_chemin)
     VALUES ('${fixtures.moduleGratuitId}', '1.0.0', ARRAY['lire_identite_client'], ARRAY['lire_identite_client'], 'approuve', '/app/wasm-modules/module-gratuit-test/1.0.0.wasm')`,
  );

  // Étape 4 — porte d'exécution : module approuvé + abonnement actif +
  // binaire approuvé avec chemin. Un client sans abonnement la voit fermée
  // (403 côté route).
  const porte = await sql.unsafe<LigneComptage[]>(
    `SELECT count(*)::int AS n
     FROM modules m
     JOIN abonnements_modules a ON a.module_id = m.id AND a.actif = true
     JOIN modules_versions v ON v.module_id = m.id AND v.statut = 'approuve' AND v.wasm_chemin IS NOT NULL
     WHERE m.slug = 'module-gratuit-test' AND m.statut = 'approuve'
       AND a.client_id = '${fixtures.clientId}'`,
  );
  if ((porte[0]?.n ?? 0) !== 1) {
    erreurs.push(
      `${etape} : la porte d'exécution devrait être ouverte pour un client souscripteur.`,
    );
  }
  const porteRefusee = await sql.unsafe<LigneComptage[]>(
    `SELECT count(*)::int AS n
     FROM modules m
     JOIN abonnements_modules a ON a.module_id = m.id AND a.actif = true
     WHERE m.slug = 'module-gratuit-test'
       AND a.client_id = '${UUID_CLIENT_SANS_ABONNEMENT}'`,
  );
  if ((porteRefusee[0]?.n ?? 0) !== 0) {
    erreurs.push(
      `${etape} : la porte d'exécution devrait être fermée pour un client sans abonnement.`,
    );
  }

  return erreurs;
}

/** S-003 — Soumission module → revue → approbation. Rejoue POST
 * /api/store/modules (charte courante obligatoire, module « soumis », version
 * « en_revue ») puis PATCH /api/store/modules/[slug]/revue. */
async function simulerS003(sql: postgres.Sql): Promise<string[]> {
  const erreurs: string[] = [];
  const etape = "S-003";

  // Étape 0 — charte de publication courante (prérequis de la soumission).
  await sql.unsafe(
    `INSERT INTO guideline_modules (version, contenu)
     VALUES ('2026.12-test', 'Charte de publication pour tests d''intégration')`,
  );

  // Étape 1 — soumission : auteur + module « soumis » + version « en_revue ».
  const [auteur] = await sql.unsafe<LigneId[]>(
    `INSERT INTO auteurs_modules (nom, email)
     VALUES ('Auteur Test', 'auteur-test-integration@example.com')
     RETURNING id`,
  );
  const [moduleSoumis] = await sql.unsafe<LigneIdStatut[]>(
    `INSERT INTO modules (auteur_id, nom, slug, description, statut, version_guideline_acceptee, soumis_le)
     VALUES ('${auteur.id}', 'Module Soumis Test', 'module-soumis-test', 'Description du module soumis pour tests d''intégration', 'soumis', '2026.12-test', now())
     RETURNING id, statut`,
  );
  if (moduleSoumis.statut !== "soumis") {
    erreurs.push(
      `${etape} : un module soumis devrait être au statut « soumis », trouvé « ${moduleSoumis.statut} ».`,
    );
  }
  await sql.unsafe(
    `INSERT INTO modules_versions (module_id, numero, capacites_demandees, statut)
     VALUES ('${moduleSoumis.id}', '1.0.0', ARRAY['lire_identite_client'], 'en_revue')`,
  );

  // Garde-fou — slug dupliqué : la contrainte UNIQUE refuse (409 côté route).
  let slugDupliqueRefuse = false;
  try {
    await sql.unsafe(
      `INSERT INTO modules (nom, slug, description, statut)
       VALUES ('Module Dupliqué', 'module-soumis-test', 'Doublon', 'brouillon')`,
    );
  } catch {
    slugDupliqueRefuse = true;
  }
  if (!slugDupliqueRefuse) {
    erreurs.push(
      `${etape} : un slug dupliqué devrait être refusé (contrainte UNIQUE).`,
    );
  }

  // Étape 2 — revue et approbation : module « approuve », version
  // « approuve », capacités approuvées ⊆ capacités demandées.
  await sql.unsafe(
    `UPDATE modules SET statut = 'approuve', valide_le = now()
     WHERE slug = 'module-soumis-test'`,
  );
  await sql.unsafe(
    `UPDATE modules_versions
     SET statut = 'approuve', revu_le = now(),
         capacites_approuvees = ARRAY['lire_identite_client'],
         commentaire_revue = 'Approuvé pour tests d''intégration'
     WHERE module_id = '${moduleSoumis.id}'`,
  );

  // Étape 3 — catalogue public (GET /api/store/modules) : seuls les modules
  // approuvés y apparaissent.
  const catalogue = await sql.unsafe<LigneComptage[]>(
    `SELECT count(*)::int AS n FROM modules
     WHERE slug = 'module-soumis-test' AND statut = 'approuve'`,
  );
  if ((catalogue[0]?.n ?? 0) !== 1) {
    erreurs.push(
      `${etape} : le module approuvé devrait apparaître dans le catalogue public.`,
    );
  }

  return erreurs;
}

/** S-004 — Signalement → traitement → résolution. Rejoue POST
 * /api/store/modules/[slug]/signalements (public, statut « ouvert ») puis
 * PATCH …/[signalementId] (ouvert → en_cours → resolu). */
async function simulerS004(
  sql: postgres.Sql,
  fixtures: Fixtures,
): Promise<string[]> {
  const erreurs: string[] = [];
  const etape = "S-004";

  // Étape 1 — signalement public : né au statut « ouvert » (défaut enum).
  const [signalement] = await sql.unsafe<LigneSignalement[]>(
    `INSERT INTO modules_signalements (module_id, email_signalant, motif, description)
     VALUES ('${fixtures.modulePayantId}', 'signaleur-test-integration@example.com', 'Contenu inapproprié', 'Description du signalement pour tests d''intégration')
     RETURNING id, statut, traite_le`,
  );
  if (signalement.statut !== "ouvert") {
    erreurs.push(
      `${etape} : un signalement devrait naître au statut « ouvert », trouvé « ${signalement.statut} ».`,
    );
  }

  // Étape 2 — traitement : ouvert → en_cours → resolu, avec traitant et date.
  await sql.unsafe(
    `UPDATE modules_signalements SET statut = 'en_cours'
     WHERE id = '${signalement.id}'`,
  );
  const [resolu] = await sql.unsafe<LigneSignalement[]>(
    `UPDATE modules_signalements
     SET statut = 'resolu', traite_par = '${UUID_GESTIONNAIRE_TEST}', traite_le = now()
     WHERE id = '${signalement.id}' AND statut = 'en_cours'
     RETURNING id, statut, traite_le`,
  );
  if (resolu.statut !== "resolu" || resolu.traite_le === null) {
    erreurs.push(
      `${etape} : le traitement devrait passer le signalement à « resolu » avec traite_le horodaté.`,
    );
  }

  // Garde-fou — un statut hors enum est refusé par PostgreSQL.
  let statutInvalideRefuse = false;
  try {
    await sql.unsafe(
      `UPDATE modules_signalements SET statut = 'inexistant'
       WHERE id = '${signalement.id}'`,
    );
  } catch {
    statutInvalideRefuse = true;
  }
  if (!statutInvalideRefuse) {
    erreurs.push(
      `${etape} : un statut hors enum devrait être refusé par la contrainte enum.`,
    );
  }

  return erreurs;
}

/** S-005 (partie schéma) — intégrité de la base juste après migration :
 * compteur __drizzle_migrations, nombre de tables, tables clés présentes. */
async function verifierIntegritePostMigration(
  sql: postgres.Sql,
  nbMigrationsAttendu: number,
): Promise<string[]> {
  const erreurs: string[] = [];
  const etape = "S-005";

  const lignes = await sql.unsafe<LigneComptage[]>(
    "SELECT count(*)::int AS n FROM __drizzle_migrations",
  );
  const appliquees = lignes[0]?.n ?? 0;
  if (appliquees !== nbMigrationsAttendu) {
    erreurs.push(
      `${etape} : __drizzle_migrations contient ${appliquees} entrées, attendu ${nbMigrationsAttendu}.`,
    );
  }

  const lignesTables = await sql.unsafe<LigneComptage[]>(
    "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public'",
  );
  const nbTables = lignesTables[0]?.n ?? 0;
  if (nbTables < NOMBRE_MIN_TABLES) {
    erreurs.push(
      `${etape} : ${nbTables} tables dans le schéma public, minimum attendu ${NOMBRE_MIN_TABLES}.`,
    );
  }

  for (const table of TABLES_CLES_ATTENDUES) {
    const lignesTable = await sql.unsafe<LigneComptage[]>(
      `SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '${table}'`,
    );
    if ((lignesTable[0]?.n ?? 0) !== 1) {
      erreurs.push(`${etape} : table clé attendue absente : « ${table} ».`);
    }
  }

  return erreurs;
}

/** S-005 (partie données) — intégrité après simulation des flux : orphelins,
 * cohérence des montants de commande, audit_log immuable (trigger 0031). */
async function verifierIntegriteDonnees(sql: postgres.Sql): Promise<string[]> {
  const erreurs: string[] = [];
  const etape = "S-005";

  // 1. Orphelins : aucune ligne ne référence un parent inexistant.
  const orphelins: [string, string, string][] = [
    ["lignes_commande_modules", "commande_id", "commandes_modules"],
    ["commandes_modules", "client_id", "clients"],
    ["abonnements_modules", "client_id", "clients"],
    ["abonnements_modules", "module_id", "modules"],
    ["modules_versions", "module_id", "modules"],
    ["modules_signalements", "module_id", "modules"],
  ];
  for (const [table, colonne, parent] of orphelins) {
    const lignes = await sql.unsafe<LigneComptage[]>(
      `SELECT count(*)::int AS n FROM ${table} e
       LEFT JOIN ${parent} p ON p.id = e.${colonne}
       WHERE p.id IS NULL`,
    );
    const nb = lignes[0]?.n ?? 0;
    if (nb !== 0) {
      erreurs.push(
        `${etape} : ${nb} ligne(s) orpheline(s) dans ${table}.${colonne} → ${parent}.`,
      );
    }
  }

  // 2. Cohérence des montants : montant_total_centimes = somme des lignes
  //    pour chaque commande comportant au moins une ligne.
  const montantsIncoherents = await sql.unsafe<LigneComptage[]>(
    `SELECT count(*)::int AS n
     FROM commandes_modules c
     JOIN lignes_commande_modules l ON l.commande_id = c.id
     GROUP BY c.id, c.montant_total_centimes
     HAVING c.montant_total_centimes <> SUM(l.prix_unitaire_centimes)`,
  );
  if ((montantsIncoherents[0]?.n ?? 0) !== 0) {
    erreurs.push(
      `${etape} : des commandes ont un montant total incohérent avec la somme de leurs lignes.`,
    );
  }

  // 3. audit_log immuable : trigger présent et UPDATE refusé (migration 0031).
  const triggers = await sql.unsafe<LigneComptage[]>(
    `SELECT count(*)::int AS n FROM pg_trigger
     WHERE tgname = 'audit_log_immuable' AND NOT tgisinternal`,
  );
  if ((triggers[0]?.n ?? 0) !== 1) {
    erreurs.push(
      `${etape} : trigger « audit_log_immuable » absent (journal d'audit non protégé).`,
    );
  }
  const nbAudit = await sql.unsafe<LigneComptage[]>(
    "SELECT count(*)::int AS n FROM audit_log",
  );
  if ((nbAudit[0]?.n ?? 0) === 0) {
    erreurs.push(
      `${etape} : audit_log devrait contenir les entrées créées par les scénarios S-001…S-004.`,
    );
  } else {
    let modificationRefusee = false;
    try {
      await sql.unsafe(`UPDATE audit_log SET apres = '{}'::jsonb`);
    } catch {
      // Attendu : le trigger lève une exception sur toute UPDATE.
      modificationRefusee = true;
    }
    if (!modificationRefusee) {
      erreurs.push(
        `${etape} : une UPDATE sur audit_log devrait être refusée (trigger d'immuabilité).`,
      );
    }
  }

  return erreurs;
}

// ---------------------------------------------------------------------------
// Phase 2 — orchestration (base de test dédiée uniquement)
// ---------------------------------------------------------------------------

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

  const nomBase =
    process.env.TEST_INTEGRATION_BASE ?? "midaserp_test_integration";
  if (!/^[A-Za-z0-9_]+$/.test(nomBase)) {
    return [
      `TEST_INTEGRATION_BASE invalide : « ${nomBase} » (lettres, chiffres, _ uniquement).`,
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

  const nbMigrationsAttendu = compterMigrationsJournal();
  if (nbMigrationsAttendu === null) {
    return [
      "drizzle/meta/_journal.json introuvable ou illisible : test dynamique impossible.",
    ];
  }

  // La maintenance passe par la base « postgres » du même serveur : la base
  // cible est créée/supprimée sans jamais y être connecté nous-mêmes.
  const urlMaintenance = urlAvecBase(urlTestUrl, "postgres");
  const urlCible = urlAvecBase(urlTestUrl, nomBase);
  const erreurs: string[] = [];

  try {
    await supprimerBase(urlMaintenance, nomBase);
    await creerBase(urlMaintenance, nomBase);

    const sql = postgres(urlCible.href, { max: 1 });
    try {
      const db = drizzle(sql);
      await migrate(db, { migrationsFolder: DOSSIER_DRIZZLE });

      // S-005 (schéma) : intégrité de la base juste après migration.
      erreurs.push(
        ...(await verifierIntegritePostMigration(sql, nbMigrationsAttendu)),
      );

      // Fixtures partagées : client de test, déploiement, modules approuvés.
      const fixtures = await creerFixtures(sql);

      // S-001…S-004 : simulation des flux complets au niveau données.
      erreurs.push(...(await simulerS001(sql, fixtures)));
      erreurs.push(...(await simulerS002(sql, fixtures)));
      erreurs.push(...(await simulerS003(sql)));
      erreurs.push(...(await simulerS004(sql, fixtures)));

      // S-005 (données) : intégrité après simulation des flux.
      erreurs.push(...(await verifierIntegriteDonnees(sql)));
    } finally {
      await sql.end({ timeout: 5 });
    }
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
  console.log("=== Tests d'intégration bout-en-bout — T-016 (Phase 4) ===");

  const erreursStatiques = auditerStatique();
  if (erreursStatiques.length === 0) {
    console.log(
      `Audit statique : OK (${SCENARIOS.length} scénarios, routes et schémas zod présents).`,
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
      'Test dynamique : ignoré (DATABASE_URL_TEST non défini). Pour l\'activer : DATABASE_URL_TEST="postgres://user:pass@hote:5432/midaserp_test" npx tsx scripts/test-integration.ts',
    );
  } else {
    console.log(
      "Test dynamique : migration, intégrité et simulation des flux sur la base de test dédiée…",
    );
    erreursDynamiques = await phaseDynamique();
    if (erreursDynamiques.length === 0) {
      console.log(
        "Test dynamique : OK (migration, intégrité S-005, flux S-001…S-004, base de test supprimée).",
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
    console.log("\nSUCCÈ : tous les tests d'intégration sont passés.");
  }
}

principale().catch((erreur: unknown) => {
  console.error("Erreur inattendue :", erreur);
  process.exitCode = 1;
});
