import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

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
  verifierDebitCleApi,
  verifierDebitCleApiProbleme,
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

  // --- Fonctions d'entrée principales (intègrent estLimiteCleApi + enregistrerRequeteCleApi) ---

  function requete(): NextRequest {
    return new Request("https://api.exemple.fr/api/public/v1/evenements") as unknown as NextRequest;
  }

  describe("verifierDebitCleApi", () => {
    it("sous quota → retourne null et enregistre la requête", async () => {
      // compteur sous le seuil : pas limité
      mockLimit.mockResolvedValue([{ compteur: 10, expireLe: new Date(Date.now() + 60_000) }]);

      const resultat = await verifierDebitCleApi(
        requete(),
        CLE_ID,
        ROUTE,
        DROIT_LECTURE,
        DEFAUT_CLE_API_LECTURE,
      );

      expect(resultat).toBeNull();
      // enregistrerRequeteCleApi doit avoir été appelé (upsert)
      expect(mockInsert).toHaveBeenCalled();
      expect(mockOnConflictDoUpdate).toHaveBeenCalled();
    });

    it("quota atteint → retourne 429 JSON avec message et header retry-after", async () => {
      mockLimit.mockResolvedValue([{ compteur: 120, expireLe: new Date(Date.now() + 60_000) }]);

      const resultat = await verifierDebitCleApi(
        requete(),
        CLE_ID,
        ROUTE,
        DROIT_LECTURE,
        DEFAUT_CLE_API_LECTURE,
      );

      expect(resultat).not.toBeNull();
      expect(resultat?.status).toBe(429);
      expect(resultat?.headers.get("retry-after")).toBe("60");
      await expect(resultat?.json()).resolves.toEqual({
        error: "Trop de requêtes, réessayez plus tard",
      });
    });

    it("fail-open DB (estLimiteCleApi erreur) → retourne null (laisse passer) et log console.error", async () => {
      const erreurConsole = vi.spyOn(console, "error").mockImplementation(() => {});
      mockLimit.mockRejectedValue(new Error("DB down"));

      const resultat = await verifierDebitCleApi(
        requete(),
        CLE_ID,
        ROUTE,
        DROIT_LECTURE,
        DEFAUT_CLE_API_LECTURE,
      );

      expect(resultat).toBeNull();
      expect(erreurConsole).toHaveBeenCalled();
      // Le message de fail-open provient de estLimiteCleApi
      expect(erreurConsole.mock.calls.some((args) => String(args[0]).includes("[limiteur-cles-api]"))).toBe(true);

      erreurConsole.mockRestore();
    });

    it("applique les différentes configs (LECTURE, ECRITURE, QUOTA_LICENCE_VERIFIER)", async () => {
      // LECTURE : 119 < 120 → passe
      mockLimit.mockResolvedValue([{ compteur: 119, expireLe: new Date(Date.now() + 60_000) }]);
      await expect(
        verifierDebitCleApi(requete(), CLE_ID, ROUTE, DROIT_LECTURE, DEFAUT_CLE_API_LECTURE),
      ).resolves.toBeNull();

      // ECRITURE : 30 >= 30 → bloqué
      mockLimit.mockResolvedValue([{ compteur: 30, expireLe: new Date(Date.now() + 60_000) }]);
      const refusEcriture = await verifierDebitCleApi(
        requete(),
        CLE_ID,
        ROUTE,
        DROIT_ECRITURE,
        DEFAUT_CLE_API_ECRITURE,
      );
      expect(refusEcriture?.status).toBe(429);
      expect(refusEcriture?.headers.get("retry-after")).toBe("60");

      // QUOTA_LICENCE_VERIFIER : 600 >= 600 → bloqué
      mockLimit.mockResolvedValue([{ compteur: 600, expireLe: new Date(Date.now() + 60_000) }]);
      const refusLicence = await verifierDebitCleApi(
        requete(),
        CLE_ID,
        "licence",
        "verifier",
        QUOTA_LICENCE_VERIFIER,
      );
      expect(refusLicence?.status).toBe(429);
      expect(refusLicence?.headers.get("retry-after")).toBe("60");

      // QUOTA_LICENCE_VERIFIER : 599 < 600 → passe
      mockLimit.mockResolvedValue([{ compteur: 599, expireLe: new Date(Date.now() + 60_000) }]);
      await expect(
        verifierDebitCleApi(requete(), CLE_ID, "licence", "verifier", QUOTA_LICENCE_VERIFIER),
      ).resolves.toBeNull();
    });

    it("ne PAS appeler enregistrerRequeteCleApi si limité (quota atteint)", async () => {
      mockLimit.mockResolvedValue([{ compteur: 120, expireLe: new Date(Date.now() + 60_000) }]);

      const resultat = await verifierDebitCleApi(
        requete(),
        CLE_ID,
        ROUTE,
        DROIT_LECTURE,
        DEFAUT_CLE_API_LECTURE,
      );

      expect(resultat?.status).toBe(429);
      // Aucun upsert d'enregistrement ne doit avoir lieu quand la requête est refusée
      expect(mockInsert).not.toHaveBeenCalled();
      expect(mockValues).not.toHaveBeenCalled();
      expect(mockOnConflictDoUpdate).not.toHaveBeenCalled();
    });
  });

  describe("verifierDebitCleApiProbleme (RFC 7807)", () => {
    it("sous quota → retourne null", async () => {
      mockLimit.mockResolvedValue([{ compteur: 0, expireLe: new Date(Date.now() + 60_000) }]);

      const resultat = await verifierDebitCleApiProbleme(
        requete(),
        CLE_ID,
        ROUTE,
        DROIT_LECTURE,
        DEFAUT_CLE_API_LECTURE,
      );

      expect(resultat).toBeNull();
    });

    it("quota atteint → retourne 429 application/problem+json avec corps RFC 7807 et retry-after conservé", async () => {
      mockLimit.mockResolvedValue([{ compteur: 120, expireLe: new Date(Date.now() + 60_000) }]);

      const resultat = await verifierDebitCleApiProbleme(
        requete(),
        CLE_ID,
        ROUTE,
        DROIT_LECTURE,
        DEFAUT_CLE_API_LECTURE,
      );

      expect(resultat).not.toBeNull();
      expect(resultat?.status).toBe(429);
      expect(resultat?.headers.get("content-type")).toContain("application/problem+json");
      expect(resultat?.headers.get("retry-after")).toBe("60");
      await expect(resultat?.json()).resolves.toEqual({
        type: "about:blank",
        title: "Trop de requêtes",
        status: 429,
        detail: "Quota de requêtes dépassé, réessayez plus tard.",
      });
    });

    it("autres statuts → renvoyés inchangés (seul 429 converti, null passe tel quel)", async () => {
      // Cas non-429 en pratique : null (sous quota) doit être renvoyé inchangé.
      mockLimit.mockResolvedValue([{ compteur: 1, expireLe: new Date(Date.now() + 60_000) }]);

      const resultat = await verifierDebitCleApiProbleme(
        requete(),
        CLE_ID,
        ROUTE,
        DROIT_LECTURE,
        DEFAUT_CLE_API_LECTURE,
      );

      // Pas de conversion : la réponse null est renvoyée telle quelle
      expect(resultat).toBeNull();
      // Et surtout pas une réponse problem+json
      expect(resultat).not.toBeInstanceOf(Response);
    });
  });
});

describe("verifierDebitCleApi", () => {
  const CLE_ID = "cle-api-test-123";
  const ROUTE = "evenements";
  const ACTION = "lecture";

  function requete(): NextRequest {
    return new Request("https://api.exemple.fr/api/public/v1/evenements") as unknown as NextRequest;
  }

  it("sous quota -> null (pas de refus) et enregistre la requête", async () => {
    // Pas de ligne existante : compteur = 0, donc pas limité
    mockLimit.mockResolvedValue([]);

    const resultat = await verifierDebitCleApi(requete(), CLE_ID, ROUTE, ACTION, DEFAUT_CLE_API_LECTURE);

    expect(resultat).toBeNull();
    // enregistrerRequeteCleApi doit avoir été appelé (upsert)
    expect(mockInsert).toHaveBeenCalled();
    expect(mockValues).toHaveBeenCalledWith(
      expect.objectContaining({
        cle: `api:cle:${CLE_ID}:${ROUTE}:${ACTION}`,
        compteur: 1,
      }),
    );
    expect(mockOnConflictDoUpdate).toHaveBeenCalled();
  });

  it("quota atteint -> 429 JSON avec error et header retry-after, sans enregistrement", async () => {
    // Compteur au seuil : limité
    mockLimit.mockResolvedValue([{ compteur: 120, expireLe: new Date(Date.now() + 60_000) }]);

    const resultat = await verifierDebitCleApi(requete(), CLE_ID, ROUTE, ACTION, DEFAUT_CLE_API_LECTURE);

    expect(resultat).not.toBeNull();
    expect(resultat!.status).toBe(429);
    expect(resultat!.headers.get("retry-after")).toBe("60");
    await expect(resultat!.json()).resolves.toEqual({
      error: "Trop de requêtes, réessayez plus tard",
    });
    // Ne doit PAS enregistrer la requête quand c'est limité
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("fail-open DB (estLimiteCleApi en erreur) -> null (laisse passer) et log console.error", async () => {
    const spyError = vi.spyOn(console, "error").mockImplementation(() => {});
    mockLimit.mockRejectedValue(new Error("DB down"));

    const resultat = await verifierDebitCleApi(requete(), CLE_ID, ROUTE, ACTION, DEFAUT_CLE_API_LECTURE);

    expect(resultat).toBeNull();
    expect(spyError).toHaveBeenCalled();
    // Le message de log doit mentionner le limiteur
    const messages = spyError.mock.calls.map((args) => String(args[0]));
    expect(messages.some((m) => m.includes("[limiteur-cles-api]"))).toBe(true);
    spyError.mockRestore();
  });

  it("respecte les configs différentes (ECRITURE plus stricte que LECTURE)", async () => {
    // compteur 30 atteint le seuil ECRITURE (30) mais pas LECTURE (120)
    mockLimit.mockResolvedValue([{ compteur: 30, expireLe: new Date(Date.now() + 60_000) }]);

    const refusEcriture = await verifierDebitCleApi(
      requete(),
      CLE_ID,
      ROUTE,
      "ecriture",
      DEFAUT_CLE_API_ECRITURE,
    );
    expect(refusEcriture?.status).toBe(429);

    // Même compteur, mais config LECTURE (seuil 120) -> passe
    vi.clearAllMocks();
    mockLimit.mockResolvedValue([{ compteur: 30, expireLe: new Date(Date.now() + 60_000) }]);
    mockOnConflictDoUpdate.mockResolvedValue(undefined);
    mockDeleteWhere.mockResolvedValue(undefined);
    mockDelete.mockReturnValue({ where: mockDeleteWhere });

    const refusLecture = await verifierDebitCleApi(
      requete(),
      CLE_ID,
      ROUTE,
      "lecture",
      DEFAUT_CLE_API_LECTURE,
    );
    expect(refusLecture).toBeNull();
    expect(mockInsert).toHaveBeenCalled();
  });

  it("respecte la config QUOTA_LICENCE_VERIFIER (600/min) et le header retry-after", async () => {
    mockLimit.mockResolvedValue([{ compteur: 600, expireLe: new Date(Date.now() + 60_000) }]);

    const resultat = await verifierDebitCleApi(
      requete(),
      "cle-licence",
      "licence",
      "verifier",
      QUOTA_LICENCE_VERIFIER,
    );

    expect(resultat?.status).toBe(429);
    expect(resultat?.headers.get("retry-after")).toBe("60");
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("utilise des clés composées différentes selon cleId/route/action", async () => {
    mockLimit.mockResolvedValue([]);

    await verifierDebitCleApi(requete(), "cle-A", "evenements", "lecture", DEFAUT_CLE_API_LECTURE);
    const premiereCle = mockValues.mock.calls[0]?.[0]?.cle;

    vi.clearAllMocks();
    mockLimit.mockResolvedValue([]);
    mockOnConflictDoUpdate.mockResolvedValue(undefined);
    mockDeleteWhere.mockResolvedValue(undefined);
    mockDelete.mockReturnValue({ where: mockDeleteWhere });

    await verifierDebitCleApi(requete(), "cle-B", "billets", "ecriture", DEFAUT_CLE_API_ECRITURE);
    const deuxiemeCle = mockValues.mock.calls[0]?.[0]?.cle;

    expect(premiereCle).toBe("api:cle:cle-A:evenements:lecture");
    expect(deuxiemeCle).toBe("api:cle:cle-B:billets:ecriture");
    expect(premiereCle).not.toBe(deuxiemeCle);
  });
});

describe("verifierDebitCleApiProbleme (RFC 7807)", () => {
  const CLE_ID = "cle-api-test-123";
  const ROUTE = "evenements";
  const ACTION = "lecture";

  function requete(): NextRequest {
    return new Request("https://api.exemple.fr/api/public/v1/evenements") as unknown as NextRequest;
  }

  it("sous quota -> null", async () => {
    mockLimit.mockResolvedValue([]);

    const resultat = await verifierDebitCleApiProbleme(
      requete(),
      CLE_ID,
      ROUTE,
      ACTION,
      DEFAUT_CLE_API_LECTURE,
    );

    expect(resultat).toBeNull();
    expect(mockInsert).toHaveBeenCalled();
  });

  it("quota atteint -> 429 application/problem+json avec champs RFC 7807 et retry-after conservé", async () => {
    mockLimit.mockResolvedValue([{ compteur: 120, expireLe: new Date(Date.now() + 60_000) }]);

    const resultat = await verifierDebitCleApiProbleme(
      requete(),
      CLE_ID,
      ROUTE,
      ACTION,
      DEFAUT_CLE_API_LECTURE,
    );

    expect(resultat).not.toBeNull();
    expect(resultat!.status).toBe(429);
    expect(resultat!.headers.get("content-type")).toContain("application/problem+json");
    expect(resultat!.headers.get("retry-after")).toBe("60");

    const body = await resultat!.json();
    expect(body).toEqual({
      type: "about:blank",
      title: "Trop de requêtes",
      status: 429,
      detail: "Quota de requêtes dépassé, réessayez plus tard.",
    });
  });

  it("ne doit pas enregistrer la requête quand le quota est atteint", async () => {
    mockLimit.mockResolvedValue([{ compteur: 999, expireLe: new Date(Date.now() + 60_000) }]);

    await verifierDebitCleApiProbleme(requete(), CLE_ID, ROUTE, ACTION, DEFAUT_CLE_API_LECTURE);

    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("autres statuts (non 429) renvoyés inchangés (null passthrough)", async () => {
    // verifierDebitCleApi ne retourne aujourd'hui que null ou 429.
    // Le contrat de code est : si refus === null OU status !== 429 => renvoyer refus tel quel.
    // On vérifie le passthrough null (cas non-429) ; la garde `status !== 429` couvre aussi 400/403.
    mockLimit.mockResolvedValue([]);

    const resultat = await verifierDebitCleApiProbleme(
      requete(),
      CLE_ID,
      ROUTE,
      ACTION,
      DEFAUT_CLE_API_LECTURE,
    );

    expect(resultat).toBeNull();
  });
});
