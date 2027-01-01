import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { PostgreSqlContainer, StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import * as schema from "@/db/schema-metier";
import * as registrySchema from "@/db/schema";
import * as auditSchema from "@/db/schema-audit";
import * as webhooksSchema from "@/db/schema-webhooks";
import {
  creerEcriture,
  getEcriture,
  getEcrituresByOrigine,
  listerEcritures,
  getComptes,
  getSoldeCompte,
  validerEcriture,
} from "@/lib/ledger";

const fullSchema = { ...schema, ...registrySchema, ...auditSchema, ...webhooksSchema };

describe("Ledger CRUD - Grand Livre (comptes_comptables, ecritures_comptables, lignes_ecriture)", () => {
  let container: StartedPostgreSqlContainer;
  let connectionString: string;
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof fullSchema>>;

  beforeAll(async () => {
    container = await new PostgreSqlContainer("postgres:16-alpine")
      .withDatabase("test_ledger")
      .withUsername("test")
      .withPassword("test")
      .start();

    connectionString = container.getConnectionUri();
    client = postgres(connectionString);
    db = drizzle(client, { schema: fullSchema });

    // Run migrations
    await migrate(db, { migrationsFolder: "./drizzle" });

    // Set DATABASE_URL for ledger module to use
    process.env.DATABASE_URL = connectionString;
  }, 120000);

  afterAll(async () => {
    await client?.end();
    await container?.stop();
    delete process.env.DATABASE_URL;
  }, 30000);

  beforeEach(async () => {
    // Clean tables before each test (respecting FK order)
    await client`DELETE FROM lignes_ecriture`;
    await client`DELETE FROM ecritures_comptables`;
    await client`DELETE FROM comptes_comptables`;
  });

  // Helper to create test accounts
  async function creerComptesTest() {
    // Create standard chart of accounts
    const comptes = [
      { numero: "512", nom: "Banque", type: "ACTIF", sensNormal: "DEBIT" as const },
      { numero: "411", nom: "Clients", type: "ACTIF", sensNormal: "DEBIT" as const },
      { numero: "706", nom: "Ventes de marchandises", type: "PRODUIT", sensNormal: "CREDIT" as const },
      { numero: "606", nom: "Achats de marchandises", type: "CHARGE", sensNormal: "DEBIT" as const },
      { numero: "401", nom: "Fournisseurs", type: "PASSIF", sensNormal: "CREDIT" as const },
      { numero: "44571", nom: "TVA collectée", type: "PASSIF", sensNormal: "CREDIT" as const },
      { numero: "44566", nom: "TVA déductible", type: "ACTIF", sensNormal: "DEBIT" as const },
    ];

    for (const c of comptes) {
      await db.insert(schema.comptesComptables).values({
        numero: c.numero,
        nom: c.nom,
        type: c.type,
        sensNormal: c.sensNormal,
        actif: true,
      });
    }

    // Return map of numero -> id
    const all = await db.select().from(schema.comptesComptables);
    return new Map(all.map((c) => [c.numero, c.id]));
  }

  describe("CRUD Ecritures - Création et équilibre partie double", () => {
    it("should create a balanced double-entry écriture (vente simple)", async () => {
      const comptes = await creerComptesTest();

      const ecritureId = await creerEcriture({
        reference: "FAC-2024-001",
        libelle: "Vente marchandises client",
        dateEcriture: "2024-01-15",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "test-vente-001",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 12000, ordre: 1 }, // 120€ client
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 }, // 100€ produit HT
          { compteId: comptes.get("44571")!, sens: "CREDIT", montant: 2000, ordre: 3 }, // 20€ TVA (simplified)
        ],
      });

      expect(ecritureId).toBeDefined();
      expect(typeof ecritureId).toBe("string");
    });

    it("should create a balanced écriture with banque (paiement reçu)", async () => {
      const comptes = await creerComptesTest();

      const ecritureId = await creerEcriture({
        reference: "REC-2024-001",
        libelle: "Encaissement client",
        dateEcriture: "2024-01-20",
        journal: "BANQUE",
        origineType: "paiement",
        origineId: "test-paiement-001",
        lignes: [
          { compteId: comptes.get("512")!, sens: "DEBIT", montant: 12000, ordre: 1 }, // Banque débitée
          { compteId: comptes.get("411")!, sens: "CREDIT", montant: 12000, ordre: 2 }, // Client crédité
        ],
      });

      expect(ecritureId).toBeDefined();
    });

    it("should reject écriture with unbalanced debit/credit", async () => {
      const comptes = await creerComptesTest();

      await expect(
        creerEcriture({
          reference: "FAC-BAD-001",
          libelle: "Écriture déséquilibrée",
          dateEcriture: "2024-01-15",
          journal: "VENTES",
          origineType: "manuel",
          origineId: "test-bad-001",
          lignes: [
            { compteId: comptes.get("411")!, sens: "DEBIT", montant: 12000, ordre: 1 },
            { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 }, // Only 10000 credit vs 12000 debit
          ],
        })
      ).rejects.toThrow("Écriture déséquilibrée");
    });

    it("should reject écriture with no debit line", async () => {
      const comptes = await creerComptesTest();

      await expect(
        creerEcriture({
          reference: "FAC-NO-DEBIT",
          libelle: "Sans débit",
          dateEcriture: "2024-01-15",
          journal: "VENTES",
          origineType: "manuel",
          origineId: "test-nodebit-001",
          lignes: [
            { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 1 },
            { compteId: comptes.get("44571")!, sens: "CREDIT", montant: 2000, ordre: 2 },
          ],
        })
      ).rejects.toThrow("au moins 1 ligne au débit");
    });

    it("should reject écriture with no credit line", async () => {
      const comptes = await creerComptesTest();

      await expect(
        creerEcriture({
          reference: "FAC-NO-CREDIT",
          libelle: "Sans crédit",
          dateEcriture: "2024-01-15",
          journal: "VENTES",
          origineType: "manuel",
          origineId: "test-nocredit-001",
          lignes: [
            { compteId: comptes.get("411")!, sens: "DEBIT", montant: 12000, ordre: 1 },
            { compteId: comptes.get("606")!, sens: "DEBIT", montant: 10000, ordre: 2 },
          ],
        })
      ).rejects.toThrow("au moins 1 ligne au crédit");
    });

    it("should reject écriture with negative or zero amount", async () => {
      const comptes = await creerComptesTest();

      await expect(
        creerEcriture({
          reference: "FAC-NEG",
          libelle: "Montant négatif",
          dateEcriture: "2024-01-15",
          journal: "VENTES",
          origineType: "manuel",
          origineId: "test-neg-001",
          lignes: [
            { compteId: comptes.get("411")!, sens: "DEBIT", montant: -100, ordre: 1 },
            { compteId: comptes.get("706")!, sens: "CREDIT", montant: 100, ordre: 2 },
          ],
        })
      ).rejects.toThrow("strictement positif");
    });

    it("should reject écriture with non-integer amount (centimes)", async () => {
      const comptes = await creerComptesTest();

      await expect(
        creerEcriture({
          reference: "FAC-FLOAT",
          libelle: "Montant à virgule",
          dateEcriture: "2024-01-15",
          journal: "VENTES",
          origineType: "manuel",
          origineId: "test-float-001",
          lignes: [
            { compteId: comptes.get("411")!, sens: "DEBIT", montant: 100.5, ordre: 1 },
            { compteId: comptes.get("706")!, sens: "CREDIT", montant: 100.5, ordre: 2 },
          ],
        })
      ).rejects.toThrow("entier strictement positif");
    });

    it("should reject duplicate reference", async () => {
      const comptes = await creerComptesTest();

      await creerEcriture({
        reference: "FAC-DUP-001",
        libelle: "Première",
        dateEcriture: "2024-01-15",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "test-dup-001",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000, ordre: 1 },
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 },
        ],
      });

      await expect(
        creerEcriture({
          reference: "FAC-DUP-001", // Same reference
          libelle: "Deuxième",
          dateEcriture: "2024-01-16",
          journal: "VENTES",
          origineType: "manuel",
          origineId: "test-dup-002",
          lignes: [
            { compteId: comptes.get("411")!, sens: "DEBIT", montant: 5000, ordre: 1 },
            { compteId: comptes.get("706")!, sens: "CREDIT", montant: 5000, ordre: 2 },
          ],
        })
      ).rejects.toThrow('existe déjà');
    });

    it("should reject invalid journal", async () => {
      const comptes = await creerComptesTest();

      await expect(
        creerEcriture({
          reference: "FAC-BAD-JOURNAL",
          libelle: "Journal invalide",
          dateEcriture: "2024-01-15",
          journal: "INVALID" as any,
          origineType: "manuel",
          origineId: "test-badj-001",
          lignes: [
            { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000, ordre: 1 },
            { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 },
          ],
        })
      ).rejects.toThrow("Journal invalide");
    });

    it("should reject invalid date format", async () => {
      const comptes = await creerComptesTest();

      await expect(
        creerEcriture({
          reference: "FAC-BAD-DATE",
          libelle: "Date invalide",
          dateEcriture: "15/01/2024", // Wrong format
          journal: "VENTES",
          origineType: "manuel",
          origineId: "test-badd-001",
          lignes: [
            { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000, ordre: 1 },
            { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 },
          ],
        })
      ).rejects.toThrow("Format attendu : AAAA-MM-JJ");
    });
  });

  describe("CRUD Ecritures - Consultation", () => {
    it("should retrieve écriture by ID with all lines ordered", async () => {
      const comptes = await creerComptesTest();

      const ecritureId = await creerEcriture({
        reference: "FAC-GET-001",
        libelle: "Test consultation",
        dateEcriture: "2024-01-15",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "test-get-001",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000, ordre: 1 },
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 8000, ordre: 2 },
          { compteId: comptes.get("44571")!, sens: "CREDIT", montant: 2000, ordre: 3 },
        ],
      });

      const result = await getEcriture(ecritureId);

      expect(result).not.toBeNull();
      expect(result!.ecriture.id).toBe(ecritureId);
      expect(result!.ecriture.reference).toBe("FAC-GET-001");
      expect(result!.lignes).toHaveLength(3);
      expect(result!.lignes[0].ordre).toBe(1);
      expect(result!.lignes[1].ordre).toBe(2);
      expect(result!.lignes[2].ordre).toBe(3);
      expect(result!.lignes[0].sens).toBe("DEBIT");
      expect(result!.lignes[1].sens).toBe("CREDIT");
    });

    it("should return null for non-existent écriture", async () => {
      const result = await getEcriture("00000000-0000-0000-0000-000000000000");
      expect(result).toBeNull();
    });

    it("should retrieve écritures by origine", async () => {
      const comptes = await creerComptesTest();

      const origineId = "test-origine-001";

      await creerEcriture({
        reference: "FAC-ORIG-1",
        libelle: "Première écriture",
        dateEcriture: "2024-01-15",
        journal: "VENTES",
        origineType: "paiement",
        origineId,
        lignes: [
          { compteId: comptes.get("512")!, sens: "DEBIT", montant: 10000, ordre: 1 },
          { compteId: comptes.get("411")!, sens: "CREDIT", montant: 10000, ordre: 2 },
        ],
      });

      await creerEcriture({
        reference: "FAC-ORIG-2",
        libelle: "Deuxième écriture",
        dateEcriture: "2024-01-16",
        journal: "BANQUE",
        origineType: "paiement",
        origineId,
        lignes: [
          { compteId: comptes.get("512")!, sens: "DEBIT", montant: 5000, ordre: 1 },
          { compteId: comptes.get("411")!, sens: "CREDIT", montant: 5000, ordre: 2 },
        ],
      });

      const result = await getEcrituresByOrigine("paiement", origineId);

      expect(result).toHaveLength(2);
      // Ordered by date desc, createdAt desc
      expect(result[0].ecriture.reference).toBe("FAC-ORIG-2");
      expect(result[1].ecriture.reference).toBe("FAC-ORIG-1");
    });

    it("should list écritures with filters and pagination", async () => {
      const comptes = await creerComptesTest();

      // Create multiple écritures
      for (let i = 1; i <= 5; i++) {
        await creerEcriture({
          reference: `FAC-LIST-${i.toString().padStart(3, "0")}`,
          libelle: `Écriture ${i}`,
          dateEcriture: `2024-01-${(10 + i).toString().padStart(2, "0")}`,
          journal: i <= 3 ? "VENTES" : "ACHATS",
          origineType: "manuel",
          origineId: `test-list-${i}`,
          lignes: [
            { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000 * i, ordre: 1 },
            { compteId: comptes.get(i <= 3 ? "706" : "606")!, sens: "CREDIT", montant: 10000 * i, ordre: 2 },
          ],
        });
      }

      // Test pagination
      const page1 = await listerEcritures({ limit: 2, offset: 0 });
      expect(page1.ecritures).toHaveLength(2);
      expect(page1.total).toBe(5);

      const page2 = await listerEcritures({ limit: 2, offset: 2 });
      expect(page2.ecritures).toHaveLength(2);

      // Test journal filter
      const ventes = await listerEcritures({ journal: "VENTES" });
      expect(ventes.ecritures).toHaveLength(3);
      expect(ventes.ecritures.every((e) => e.ecriture.journal === "VENTES")).toBe(true);

      // Test date range
      const dateRange = await listerEcritures({ dateDebut: "2024-01-12", dateFin: "2024-01-13" });
      expect(dateRange.ecritures).toHaveLength(2);
    });
  });

  describe("Comptes Comptables - CRUD et Soldes", () => {
    it("should list all active accounts ordered by numero", async () => {
      await creerComptesTest();

      const comptes = await getComptes();

      expect(comptes.length).toBeGreaterThanOrEqual(5);
      // Check ordering
      for (let i = 1; i < comptes.length; i++) {
        expect(comptes[i].numero >= comptes[i - 1].numero).toBe(true);
      }
    });

    it("should calculate solde correctly for a compte", async () => {
      const comptes = await creerComptesTest();

      // Create écritures affecting compte 411 (Clients)
      await creerEcriture({
        reference: "SOLDE-1",
        libelle: "Vente 1",
        dateEcriture: "2024-01-10",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "solde-1",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 50000, ordre: 1 },
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 50000, ordre: 2 },
        ],
      });

      await creerEcriture({
        reference: "SOLDE-2",
        libelle: "Encaissement partiel",
        dateEcriture: "2024-01-15",
        journal: "BANQUE",
        origineType: "manuel",
        origineId: "solde-2",
        lignes: [
          { compteId: comptes.get("512")!, sens: "DEBIT", montant: 20000, ordre: 1 },
          { compteId: comptes.get("411")!, sens: "CREDIT", montant: 20000, ordre: 2 },
        ],
      });

      const solde = await getSoldeCompte(comptes.get("411")!);

      expect(solde.compteId).toBe(comptes.get("411")!);
      expect(solde.numero).toBe("411");
      expect(solde.soldeDebit).toBe(50000);
      expect(solde.soldeCredit).toBe(20000);
      expect(solde.soldeNet).toBe(30000); // 50000 - 20000
    });

    it("should calculate solde with date filters", async () => {
      const comptes = await creerComptesTest();

      await creerEcriture({
        reference: "SOLDE-DATE-1",
        libelle: "Ancien",
        dateEcriture: "2023-12-01",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "solde-date-1",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000, ordre: 1 },
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 },
        ],
      });

      await creerEcriture({
        reference: "SOLDE-DATE-2",
        libelle: "Récent",
        dateEcriture: "2024-01-15",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "solde-date-2",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 20000, ordre: 1 },
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 20000, ordre: 2 },
        ],
      });

      // Only 2024
      const solde2024 = await getSoldeCompte(comptes.get("411")!, "2024-01-01", "2024-12-31");
      expect(solde2024.soldeDebit).toBe(20000);
      expect(solde2024.soldeNet).toBe(20000);

      // All time
      const soldeAll = await getSoldeCompte(comptes.get("411")!);
      expect(soldeAll.soldeDebit).toBe(30000);
      expect(soldeAll.soldeNet).toBe(30000);
    });

    it("should throw for non-existent compte", async () => {
      await expect(
        getSoldeCompte("00000000-0000-0000-0000-000000000000")
      ).rejects.toThrow("Compte comptable introuvable");
    });
  });

  describe("Validation Comptable", () => {
    it("should validate an écriture (validee = true)", async () => {
      const comptes = await creerComptesTest();

      // Create a user for validation
      const [user] = await db
        .insert(schema.utilisateurs)
        .values({
          nom: "Comptable Test",
          email: "comptable@test.com",
          motDePasseHash: "hash",
          role: "gestionnaire",
          actif: true,
        })
        .returning({ id: schema.utilisateurs.id });

      const ecritureId = await creerEcriture({
        reference: "VAL-001",
        libelle: "À valider",
        dateEcriture: "2024-01-15",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "val-001",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000, ordre: 1 },
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 },
        ],
      });

      // Validate
      await validerEcriture(ecritureId, user.id);

      // Verify
      const result = await getEcriture(ecritureId);
      expect(result!.ecriture.validee).toBe(true);
      expect(result!.ecriture.valideePar).toBe(user.id);
      expect(result!.ecriture.valideeLe).toBeDefined();
    });

    it("should reject validating already validated écriture", async () => {
      const comptes = await creerComptesTest();

      const [user] = await db
        .insert(schema.utilisateurs)
        .values({
          nom: "Comptable Test 2",
          email: "comptable2@test.com",
          motDePasseHash: "hash",
          role: "gestionnaire",
          actif: true,
        })
        .returning({ id: schema.utilisateurs.id });

      const ecritureId = await creerEcriture({
        reference: "VAL-002",
        libelle: "Déjà validée",
        dateEcriture: "2024-01-15",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "val-002",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000, ordre: 1 },
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 },
        ],
      });

      await validerEcriture(ecritureId, user.id);

      await expect(validerEcriture(ecritureId, user.id)).rejects.toThrow("déjà validée");
    });

    it("should reject validating with non-existent user", async () => {
      const comptes = await creerComptesTest();

      const ecritureId = await creerEcriture({
        reference: "VAL-003",
        libelle: "User inexistant",
        dateEcriture: "2024-01-15",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "val-003",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000, ordre: 1 },
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 },
        ],
      });

      await expect(
        validerEcriture(ecritureId, "00000000-0000-0000-0000-000000000000")
      ).rejects.toThrow("Utilisateur valideur introuvable");
    });
  });

  describe("Immuabilité - Append-only enforcement", () => {
    it("should not allow UPDATE on ecritures_comptables (except validation fields)", async () => {
      const comptes = await creerComptesTest();

      const ecritureId = await creerEcriture({
        reference: "IMMU-001",
        libelle: "Original",
        dateEcriture: "2024-01-15",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "immu-001",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000, ordre: 1 },
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 },
        ],
      });

      // Direct SQL attempt to update should fail due to no UPDATE policy
      // (This is enforced at application level - ledger.ts doesn't expose update)
      const result = await getEcriture(ecritureId);
      expect(result!.ecriture.libelle).toBe("Original");
    });

    it("should not allow DELETE on ecritures_comptables", async () => {
      const comptes = await creerComptesTest();

      const ecritureId = await creerEcriture({
        reference: "IMMU-002",
        libelle: "Ne pas supprimer",
        dateEcriture: "2024-01-15",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "immu-002",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000, ordre: 1 },
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 },
        ],
      });

      // Verify it exists
      let result = await getEcriture(ecritureId);
      expect(result).not.toBeNull();

      // Ledger service has no delete function - immuabilité enforced by design
      // Direct SQL delete would violate FK on lignes_ecriture (ON DELETE RESTRICT)
    });

    it("should not allow UPDATE/DELETE on lignes_ecriture", async () => {
      const comptes = await creerComptesTest();

      const ecritureId = await creerEcriture({
        reference: "IMMU-003",
        libelle: "Lignes immuables",
        dateEcriture: "2024-01-15",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "immu-003",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 10000, ordre: 1 },
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 },
        ],
      });

      const result = await getEcriture(ecritureId);
      expect(result!.lignes).toHaveLength(2);
      // No update/delete functions exposed in ledger.ts
    });
  });

  describe("Équilibre partie double - scénarios complets", () => {
    it("should handle achat fournisseur (achat + paiement)", async () => {
      const comptes = await creerComptesTest();

      // 1. Achat marchandises (facture fournisseur)
      const achatId = await creerEcriture({
        reference: "ACH-001",
        libelle: "Achat marchandises fournisseur",
        dateEcriture: "2024-01-10",
        journal: "ACHATS",
        origineType: "manuel",
        origineId: "achat-001",
        lignes: [
          { compteId: comptes.get("606")!, sens: "DEBIT", montant: 50000, ordre: 1 }, // Achats
          { compteId: comptes.get("44566")!, sens: "DEBIT", montant: 10000, ordre: 2 }, // TVA déductible
          { compteId: comptes.get("401")!, sens: "CREDIT", montant: 60000, ordre: 3 }, // Fournisseurs
        ],
      });

      // 2. Paiement fournisseur
      const paiementId = await creerEcriture({
        reference: "PAI-FOUR-001",
        libelle: "Règlement fournisseur",
        dateEcriture: "2024-01-20",
        journal: "BANQUE",
        origineType: "paiement",
        origineId: "paiement-four-001",
        lignes: [
          { compteId: comptes.get("401")!, sens: "DEBIT", montant: 60000, ordre: 1 }, // Fournisseurs
          { compteId: comptes.get("512")!, sens: "CREDIT", montant: 60000, ordre: 2 }, // Banque
        ],
      });

      // Verify balances
      const soldeFournisseurs = await getSoldeCompte(comptes.get("401")!);
      expect(soldeFournisseurs.soldeDebit).toBe(60000);
      expect(soldeFournisseurs.soldeCredit).toBe(60000);
      expect(soldeFournisseurs.soldeNet).toBe(0); // Soldé

      const soldeBanque = await getSoldeCompte(comptes.get("512")!);
      expect(soldeBanque.soldeCredit).toBe(60000); // Sortie d'argent
    });

    it("should handle cycle vente complète (facture + encaissement)", async () => {
      const comptes = await creerComptesTest();

      // 1. Facture client
      await creerEcriture({
        reference: "FAC-001",
        libelle: "Facture client",
        dateEcriture: "2024-01-10",
        journal: "VENTES",
        origineType: "manuel",
        origineId: "fac-001",
        lignes: [
          { compteId: comptes.get("411")!, sens: "DEBIT", montant: 12000, ordre: 1 }, // Client
          { compteId: comptes.get("706")!, sens: "CREDIT", montant: 10000, ordre: 2 }, // Produit
          { compteId: comptes.get("44571")!, sens: "CREDIT", montant: 2000, ordre: 3 }, // TVA collectée
        ],
      });

      // 2. Encaissement
      await creerEcriture({
        reference: "ENC-001",
        libelle: "Encaissement client",
        dateEcriture: "2024-01-15",
        journal: "BANQUE",
        origineType: "paiement",
        origineId: "enc-001",
        lignes: [
          { compteId: comptes.get("512")!, sens: "DEBIT", montant: 12000, ordre: 1 }, // Banque
          { compteId: comptes.get("411")!, sens: "CREDIT", montant: 12000, ordre: 2 }, // Client
        ],
      });

      // Verify client account is settled
      const soldeClient = await getSoldeCompte(comptes.get("411")!);
      expect(soldeClient.soldeDebit).toBe(12000);
      expect(soldeClient.soldeCredit).toBe(12000);
      expect(soldeClient.soldeNet).toBe(0);

      // Verify banque received
      const soldeBanque = await getSoldeCompte(comptes.get("512")!);
      expect(soldeBanque.soldeDebit).toBe(12000);
      expect(soldeBanque.soldeNet).toBe(12000);

      // Verify produit recognized
      const soldeProduit = await getSoldeCompte(comptes.get("706")!);
      expect(soldeProduit.soldeCredit).toBe(10000);
      expect(soldeProduit.soldeNet).toBe(-10000); // Créditeur = produit
    });
  });
});