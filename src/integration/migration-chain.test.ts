import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { PostgreSqlContainer, StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import * as schema from "@/db/schema-metier";
import * as registrySchema from "@/db/schema";
import * as auditSchema from "@/db/schema-audit";
import * as webhooksSchema from "@/db/schema-webhooks";

const fullSchema = { ...schema, ...registrySchema, ...auditSchema, ...webhooksSchema };

describe("Migration chain validation (0000->0041) - CI ONLY", () => {
  let container: StartedPostgreSqlContainer;
  let connectionString: string;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof fullSchema>>;

  beforeAll(async () => {
    // Start PostgreSQL container
    container = await new PostgreSqlContainer("postgres:16-alpine")
      .withDatabase("test_midaserp")
      .withUsername("test")
      .withPassword("test")
      .start();

    connectionString = container.getConnectionUri();
    client = postgres(connectionString);
    db = drizzle(client, { schema: fullSchema });

    // Run all migrations
    await migrate(db, { migrationsFolder: "./drizzle" });
  }, 120000);

  afterAll(async () => {
    await client?.end();
    await container?.stop();
  }, 30000);

  it("should apply all 41 migrations successfully (0000 through 0041)", async () => {
    // Verify drizzle meta table exists and has entries
    const metaResult = await client`SELECT * FROM drizzle.__drizzle_migrations ORDER BY created_at`;
    expect(metaResult.length).toBeGreaterThanOrEqual(41); // 0000 to 0041 = 41 migrations (journal idx 0..40)
  });

  it("should have all expected tables from schema-metier.ts", async () => {
    const tables = await client`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `;

    const tableNames = tables.map((t) => t.table_name);

    // Core métier tables (Grand Livre)
    expect(tableNames).toContain("comptes_comptables");
    expect(tableNames).toContain("ecritures_comptables");
    expect(tableNames).toContain("lignes_ecriture");

    // Core user/role tables
    expect(tableNames).toContain("utilisateurs");
    expect(tableNames).toContain("artistes");
    expect(tableNames).toContain("lieux");
    expect(tableNames).toContain("evenements");

    // Financial tables
    expect(tableNames).toContain("paiements");
    expect(tableNames).toContain("mouvements");
    expect(tableNames).toContain("cotisations");
    expect(tableNames).toContain("dons");
    expect(tableNames).toContain("adherents");
    expect(tableNames).toContain("financements");
    expect(tableNames).toContain("budget");
    expect(tableNames).toContain("echeances");

    // Document/Content tables
    expect(tableNames).toContain("documents");
    expect(tableNames).toContain("pages_publiques");
    expect(tableNames).toContain("vitrine_informations");

    // Questionnaire tables
    expect(tableNames).toContain("questionnaires");
    expect(tableNames).toContain("questions_questionnaire");
    expect(tableNames).toContain("reponses_questionnaire");
    expect(tableNames).toContain("reponses_valeurs");

    // Communication tables
    expect(tableNames).toContain("echanges");
    expect(tableNames).toContain("chatter_messages");
    expect(tableNames).toContain("chatter_pieces_jointes");
    expect(tableNames).toContain("chatter_mentions");

    // Integration/External tables
    expect(tableNames).toContain("diffusion");
    expect(tableNames).toContain("diffusion_plateformes");
    expect(tableNames).toContain("releves_bancaires_imports");
    expect(tableNames).toContain("releves_bancaires_lignes");
    expect(tableNames).toContain("whatsapp_groupes");
    expect(tableNames).toContain("connecteurs_prospection");
    expect(tableNames).toContain("campagnes_prospection");
    expect(tableNames).toContain("messages_prospection");

    // Settings/Config tables
    expect(tableNames).toContain("parametres_entite");
    expect(tableNames).toContain("parametres_financiers");
    expect(tableNames).toContain("taux_tva");
    expect(tableNames).toContain("devises");
    expect(tableNames).toContain("taux_change");
    expect(tableNames).toContain("imports_solde_ouverture");
    expect(tableNames).toContain("traductions_interface");
    expect(tableNames).toContain("pages_publiques_traductions");
    expect(tableNames).toContain("vitrine_informations_traductions");

    // System tables
    expect(tableNames).toContain("abonnements_push");
    expect(tableNames).toContain("preferences_notifications");
    expect(tableNames).toContain("consentements");
    expect(tableNames).toContain("materiel");
    expect(tableNames).toContain("clefs_idempotence");
    expect(tableNames).toContain("ecritures_prorata");
    expect(tableNames).toContain("webhooks_stripe_traites");
    expect(tableNames).toContain("rate_limit_counters");
    expect(tableNames).toContain("erreurs_application");
    expect(tableNames).toContain("demandes_amelioration");
  });

  it("should have all expected tables from schema.ts (registry)", async () => {
    const tables = await client`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `;

    const tableNames = tables.map((t) => t.table_name);

    // Registry tables (noms réels schema.ts)
    expect(tableNames).toContain("clients");
    expect(tableNames).toContain("abonnements");
    expect(tableNames).toContain("paliers_tarifs");
    expect(tableNames).toContain("cles_api");
    expect(tableNames).toContain("tickets");
    expect(tableNames).toContain("modules");
    expect(tableNames).toContain("versions");
    expect(tableNames).toContain("deploiements");
    expect(tableNames).toContain("contributeurs_communaute");
    expect(tableNames).toContain("contributions_communaute");
    expect(tableNames).toContain("messages_ticket");
  });

  it("should have foreign key constraints properly defined", async () => {
    const fks = await client`
      SELECT
        tc.table_name,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
      JOIN information_schema.constraint_column_usage ccu
        ON ccu.constraint_name = tc.constraint_name
      WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = 'public'
      ORDER BY tc.table_name, kcu.column_name
    `;

    // Verify key foreign keys exist
    const fkMap = new Map<string, Set<string>>();
    for (const fk of fks) {
      if (!fkMap.has(fk.table_name)) {
        fkMap.set(fk.table_name, new Set());
      }
      fkMap.get(fk.table_name)!.add(`${fk.column_name}->${fk.foreign_table_name}.${fk.foreign_column_name}`);
    }

    // Check critical FKs for Grand Livre
    expect(fkMap.get("lignes_ecriture")?.has("ecriture_id->ecritures_comptables.id")).toBe(true);
    expect(fkMap.get("lignes_ecriture")?.has("compte_id->comptes_comptables.id")).toBe(true);
    expect(fkMap.get("ecritures_comptables")?.has("validee_par->utilisateurs.id")).toBe(true);

    // Check FKs for events
    expect(fkMap.get("evenements")?.has("lieu_id->lieux.id")).toBe(true);
    expect(fkMap.get("evenements_artistes")?.has("evenement_id->evenements.id")).toBe(true);
    expect(fkMap.get("evenements_artistes")?.has("artiste_id->artistes.id")).toBe(true);

    // Check FKs for tickets
    expect(fkMap.get("billets")?.has("evenement_id->evenements.id")).toBe(true);
    expect(fkMap.get("billets")?.has("contact_id->contacts.id")).toBe(true);
  });

  it("should have unique constraints properly defined", async () => {
    const uniques = await client`
      SELECT
        tc.table_name,
        kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
      WHERE tc.constraint_type = 'UNIQUE'
      AND tc.table_schema = 'public'
      ORDER BY tc.table_name, kcu.column_name
    `;

    const uniqueMap = new Map<string, Set<string>>();
    for (const u of uniques) {
      if (!uniqueMap.has(u.table_name)) {
        uniqueMap.set(u.table_name, new Set());
      }
      uniqueMap.get(u.table_name)!.add(u.column_name);
    }

    // Check critical unique constraints
    expect(uniqueMap.get("comptes_comptables")?.has("numero")).toBe(true);
    expect(uniqueMap.get("utilisateurs")?.has("email")).toBe(true);
    // ecritures_comptables.reference: non unique en schéma réel (unicité métier applicative si besoin)
    expect(uniqueMap.get("lignes_ecriture")?.has("ecriture_id")).toBe(true); // unique on (ecriture_id, ordre)
    expect(uniqueMap.get("diffusion")?.has("evenement_id")).toBe(true); // unique on (evenement_id, plateforme_id)
  });

  it("should have enums properly created", async () => {
    const enums = await client`
      SELECT typname, enumlabel
      FROM pg_type t
      JOIN pg_enum e ON t.oid = e.enumtypid
      WHERE t.typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
      ORDER BY typname, enumsortorder
    `;

    const enumMap = new Map<string, string[]>();
    for (const e of enums) {
      if (!enumMap.has(e.typname)) {
        enumMap.set(e.typname, []);
      }
      enumMap.get(e.typname)!.push(e.enumlabel);
    }

    // Check key enums
    expect(enumMap.get("role")?.sort()).toEqual([
      "administrateur", "artiste", "editeur", "gestionnaire", "mc", "pilotage"
    ].sort());

    expect(enumMap.get("type_compte")?.sort()).toEqual(["ACTIF", "CHARGE", "PASSIF", "PRODUIT"].sort());
    expect(enumMap.get("sens_normal")?.sort()).toEqual(["CREDIT", "DEBIT"].sort());
    expect(enumMap.get("sens_ecriture")?.sort()).toEqual(["CREDIT", "DEBIT"].sort());
    expect(enumMap.get("questionnaire_statut")?.sort()).toEqual(["archive", "brouillon", "publie"].sort());
    expect(enumMap.get("diffusion_statut")?.sort()).toEqual(["a_faire", "fait"].sort());
    expect(enumMap.get("type_erreur")?.sort()).toEqual(["client", "serveur"].sort());
    expect(enumMap.get("prospection_canal")?.sort()).toEqual(["email", "instagram", "whatsapp"].sort());
    expect(enumMap.get("prospection_statut_message")?.sort()).toEqual([
      "annule", "envoye", "relance_bloquee", "relance_envoyee_manuellement",
      "relance_programmee", "repondu"
    ].sort());
    expect(enumMap.get("type_document")?.sort()).toEqual([
      "attestation", "autre", "contrat", "convention", "correspondance",
      "devis", "facture", "justificatif", "releve_bancaire"
    ].sort());
    expect(enumMap.get("statut_signature")?.sort()).toEqual([
      "brouillon", "envoye_signature", "non_concerne", "signe"
    ].sort());
    expect(enumMap.get("statut_rapprochement")?.sort()).toEqual(["a_rapprocher", "ignoree", "rapproche"].sort());
    expect(enumMap.get("profil_organisation")?.sort()).toEqual([
      "association", "auto_entrepreneur", "comedy_clubs", "pme", "tiers_lieu"
    ].sort());
    expect(enumMap.get("chatter_entite")?.sort()).toEqual([
      "adherent", "artiste", "contact", "evenement", "paiement"
    ].sort());
    expect(enumMap.get("type_import_solde")?.sort()).toEqual(["contacts", "materiel", "tresorerie"].sort());
  });

  it("should have indexes properly created for performance", async () => {
    const indexes = await client`
      SELECT
        schemaname,
        tablename,
        indexname,
        indexdef
      FROM pg_indexes
      WHERE schemaname = 'public'
      AND indexname NOT LIKE '%_pkey'
      ORDER BY tablename, indexname
    `;

    const indexMap = new Map<string, Set<string>>();
    for (const idx of indexes) {
      if (!indexMap.has(idx.tablename)) {
        indexMap.set(idx.tablename, new Set());
      }
      indexMap.get(idx.tablename)!.add(idx.indexname);
    }

    // Check critical indexes (noms réels issus migrations/schema)
    // unique constraints créent des index sous-jacents (noms = contrainte)
    expect(indexMap.get("lignes_ecriture")?.has("lignes_ecriture_ecriture_id_ordre_unique")).toBe(true);
    expect(indexMap.get("comptes_comptables")?.has("comptes_comptables_numero_unique")).toBe(true);
    // index explicite migration 0040
    expect(indexMap.get("ecritures_prorata")?.has("ecritures_prorata_ecriture_mere_id_idx")).toBe(true);
  });
});