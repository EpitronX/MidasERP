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
import {
  construireCleComptage,
  DEFAUT_CLE_API_ECRITURE,
  DEFAUT_CLE_API_LECTURE,
  enregistrerRequeteCleApi,
  estLimiteCleApi,
  QUOTA_LICENCE_VERIFIER,
  reinitialiserCleApi,
} from "./limiteur-cles-api";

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

describe("limiteur de clés API (Postgres)", () => {
  const CLE_ID = "cle-api-test-123";
  const ROUTE = "evenements";
  const DROIT_LECTURE = "lecture" as const;
  const DROIT_ECRITURE = "ecriture" as const;

  describe("construireCleComptage", () => {
    it("génère une clé au format attendu pour la lecture", () => {
      const cle = construireCleComptage(CLE_ID, ROUTE, DROIT_LECTURE);
      expect(cle).toBe("api:cle:cle-api-test-123:evenements:lecture");
    });

    it("génère une clé au format attendu pour l'écriture", () => {
      const cle = construireCleComptage(CLE_ID, ROUTE, DROIT_ECRITURE);
      expect(cle).toBe("api:cle:cle-api-test-123:evenements:ecriture");
    });

    it("isole les clés par droit (lecture ≠ écriture)", () => {
      const cleLecture = construireCleComptage(CLE_ID, ROUTE, DROIT_LECTURE);
      const cleEcriture = construireCleComptage(CLE_ID, ROUTE, DROIT_ECRITURE);
      expect(cleLecture).not.toBe(cleEcriture);
    });

    it("isole les clés par route", () => {
      const cle1 = construireCleComptage(CLE_ID, "evenements", DROIT_LECTURE);
      const cle2 = construireCleComptage(CLE_ID, "billets", DROIT_LECTURE);
      expect(cle1).not.toBe(cle2);
    });

    it("isole les clés par cleId", () => {
      const cle1 = construireCleComptage("cle-a", ROUTE, DROIT_LECTURE);
      const cle2 = construireCleComptage("cle-b", ROUTE, DROIT_LECTURE);
      expect(cle1).not.toBe(cle2);
    });
  });

  describe("estLimiteCleApi", () => {
    it("n'est pas limité avant d'atteindre le seuil (clé inconnue → 0)", async () => {
      mockLimit.mockResolvedValue([]);
      await expect(estLimiteCleApi(CLE_ID, ROUTE, DROIT_LECTURE, DEFAUT_CLE_API_LECTURE)).resolves.toBe(false);
      expect(mockSelect).toHaveBeenCalled();
      expect(mockWhere).toHaveBeenCalled();
    });

    it("se limite au bout de maxRequetes (compteur >= seuil)", async () => {
      mockLimit.mockResolvedValue([{ compteur: 120 }]);
      await expect(estLimiteCleApi(CLE_ID, ROUTE, DROIT_LECTURE, DEFAUT_CLE_API_LECTURE)).resolves.toBe(true);
    });

    it("retourne false si compteur = seuil - 1 (juste sous le seuil)", async () => {
      mockLimit.mockResolvedValue([{ compteur: 119 }]);
      await expect(estLimiteCleApi(CLE_ID, ROUTE, DROIT_LECTURE, DEFAUT_CLE_API_LECTURE)).resolves.toBe(false);
    });

    it("applique le quota personnalisé passé en config (ex. licence 600/min)", async () => {
      mockLimit.mockResolvedValue([{ compteur: 600 }]);
      await expect(estLimiteCleApi(CLE_ID, "licence", "verifier", QUOTA_LICENCE_VERIFIER)).resolves.toBe(true);
      mockLimit.mockResolvedValue([{ compteur: 599 }]);
      await expect(estLimiteCleApi(CLE_ID, "licence", "verifier", QUOTA_LICENCE_VERIFIER)).resolves.toBe(false);
    });

    it("fail-open : retourne false en cas d'erreur DB", async () => {
      mockLimit.mockRejectedValue(new Error("DB down"));
      await expect(estLimiteCleApi(CLE_ID, ROUTE, DROIT_LECTURE, DEFAUT_CLE_API_LECTURE)).resolves.toBe(false);
    });
  });

  describe("enregistrerRequeteCleApi", () => {
    it("fait un upsert atomique (insert + onConflictDoUpdate)", async () => {
      await enregistrerRequeteCleApi(CLE_ID, ROUTE, DROIT_LECTURE, DEFAUT_CLE_API_LECTURE);
      expect(mockInsert).toHaveBeenCalled();
      expect(mockValues).toHaveBeenCalledWith(
        expect.objectContaining({
          cle: `api:cle:${CLE_ID}:${ROUTE}:${DROIT_LECTURE}`,
          compteur: 1,
        }),
      );
      expect(mockOnConflictDoUpdate).toHaveBeenCalled();
    });

    it("fail-open : ne lève pas en cas d'erreur DB", async () => {
      mockOnConflictDoUpdate.mockRejectedValue(new Error("DB down"));
      await expect(enregistrerRequeteCleApi(CLE_ID, ROUTE, DROIT_LECTURE, DEFAUT_CLE_API_LECTURE)).resolves.toBeUndefined();
    });
  });

  describe("reinitialiserCleApi", () => {
    it("supprime la clé de comptage", async () => {
      await reinitialiserCleApi(CLE_ID, ROUTE, DROIT_LECTURE);
      expect(mockDelete).toHaveBeenCalled();
      expect(mockDeleteWhere).toHaveBeenCalled();
    });

    it("fail-open : ne lève pas en cas d'erreur DB", async () => {
      mockDeleteWhere.mockRejectedValue(new Error("DB down"));
      await expect(reinitialiserCleApi(CLE_ID, ROUTE, DROIT_LECTURE)).resolves.toBeUndefined();
    });
  });

  describe("constantes de configuration", () => {
    it("DEFAUT_CLE_API_LECTURE a des valeurs cohérentes", () => {
      expect(DEFAUT_CLE_API_LECTURE.maxRequetes).toBe(120);
      expect(DEFAUT_CLE_API_LECTURE.fenetreMs).toBe(60_000);
    });

    it("DEFAUT_CLE_API_ECRITURE est plus strict que la lecture", () => {
      expect(DEFAUT_CLE_API_ECRITURE.maxRequetes).toBe(30);
      expect(DEFAUT_CLE_API_ECRITURE.fenetreMs).toBe(60_000);
      expect(DEFAUT_CLE_API_ECRITURE.maxRequetes).toBeLessThan(DEFAUT_CLE_API_LECTURE.maxRequetes);
    });

    it("QUOTA_LICENCE_VERIFIER correspond à l'ancien quota en mémoire (600/min)", () => {
      expect(QUOTA_LICENCE_VERIFIER.maxRequetes).toBe(600);
      expect(QUOTA_LICENCE_VERIFIER.fenetreMs).toBe(60_000);
    });
  });
});
