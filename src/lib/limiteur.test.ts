import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks : pas de vraie DB, on simule le module db -------------------------
// vi.mock est hissé : utiliser vi.hoisted pour créer les mocks avant.
const { mockSelect, mockFrom, mockWhere, mockLimit, mockInsert, mockValues, mockOnConflictDoUpdate, mockDelete } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockFrom: vi.fn(),
  mockWhere: vi.fn(),
  mockLimit: vi.fn(),
  mockInsert: vi.fn(),
  mockValues: vi.fn(),
  mockOnConflictDoUpdate: vi.fn(),
  mockDelete: vi.fn(),
}));

// Chaînage select → from → where → limit
vi.mocked(mockSelect).mockReturnValue({ from: mockFrom });
vi.mocked(mockFrom).mockReturnValue({ where: mockWhere });
vi.mocked(mockWhere).mockReturnValue({ limit: mockLimit });
vi.mocked(mockLimit).mockResolvedValue([]);

// Chaînage insert → values → onConflictDoUpdate
vi.mocked(mockInsert).mockReturnValue({ values: mockValues });
vi.mocked(mockValues).mockReturnValue({ onConflictDoUpdate: mockOnConflictDoUpdate });
vi.mocked(mockOnConflictDoUpdate).mockResolvedValue(undefined);

// Chaînage delete → where
const mockDeleteWhere = vi.fn().mockResolvedValue(undefined);
vi.mocked(mockDelete).mockReturnValue({ where: mockDeleteWhere });

vi.mock("@/db", () => ({
  db: {
    select: mockSelect,
    insert: mockInsert,
    delete: mockDelete,
  },
}));

// Importer APRÈS le mock pour que le module sous test utilise le mock
import { db } from "@/db";
import { estLimite, enregistrerEchec, reinitialiser } from "./limiteur";

// dbMock non utilisé directement (accès via mocks individuels), mais importé
// pour que le module sous test voie le mock via le proxy db.
void db;

beforeEach(() => {
  vi.clearAllMocks();
  // Par défaut : pas de ligne existante (clé inconnue)
  mockLimit.mockResolvedValue([]);
  // insert/values/onConflictDoUpdate résout sans erreur
  mockOnConflictDoUpdate.mockResolvedValue(undefined);
  // delete/where résout sans erreur
  mockDeleteWhere.mockResolvedValue(undefined);
  mockDelete.mockReturnValue({ where: mockDeleteWhere });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("limiteur de tentatives (Postgres)", () => {
  const CLE = "test:login@exemple.fr";

  it("n'est pas limité avant d'atteindre le seuil (clé inconnue → 0)", async () => {
    mockLimit.mockResolvedValue([]);
    await expect(estLimite(CLE)).resolves.toBe(false);
    expect(mockSelect).toHaveBeenCalled();
    expect(mockWhere).toHaveBeenCalled();
  });

  it("se limite au bout de 5 échecs (compteur >= 5)", async () => {
    mockLimit.mockResolvedValue([{ compteur: 5 }]);
    await expect(estLimite(CLE)).resolves.toBe(true);
  });

  it("retourne false si compteur = 4 (juste sous le seuil)", async () => {
    mockLimit.mockResolvedValue([{ compteur: 4 }]);
    await expect(estLimite(CLE)).resolves.toBe(false);
  });

  it("enregistrerEchec fait un upsert atomique (insert + onConflictDoUpdate)", async () => {
    await enregistrerEchec(CLE);
    expect(mockInsert).toHaveBeenCalled();
    expect(mockValues).toHaveBeenCalledWith(
      expect.objectContaining({ cle: CLE, compteur: 1 }),
    );
    expect(mockOnConflictDoUpdate).toHaveBeenCalled();
  });

  it("reinitialiser supprime la clé", async () => {
    await reinitialiser(CLE);
    expect(mockDelete).toHaveBeenCalled();
    // delete().where() a été appelé
    expect(mockDeleteWhere).toHaveBeenCalled();
  });

  it("fail-open : estLimite retourne false en cas d'erreur DB", async () => {
    mockLimit.mockRejectedValue(new Error("DB down"));
    await expect(estLimite(CLE)).resolves.toBe(false);
  });

  it("fail-open : enregistrerEchec ne lève pas en cas d'erreur DB", async () => {
    mockOnConflictDoUpdate.mockRejectedValue(new Error("DB down"));
    await expect(enregistrerEchec(CLE)).resolves.toBeUndefined();
  });

  it("fail-open : reinitialiser ne lève pas en cas d'erreur DB", async () => {
    mockDeleteWhere.mockRejectedValue(new Error("DB down"));
    await expect(reinitialiser(CLE)).resolves.toBeUndefined();
  });
});