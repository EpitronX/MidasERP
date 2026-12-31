import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucun appel HTTP réel) ---------------

// src/db : le proxy paresseux est simulé. La chaîne drizzle est
// auto-référente (select → from → where → limit renvoient le mock) ; chaque
// test surcharge `limit` / `where` avec des files « once » pour résoudre la
// première requête (abonnement) puis la seconde (options).
vi.mock("@/db", () => ({
  db: {
    select: vi.fn(),
    from: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(),
  },
}));

// src/lib/cle-interne : NON mockée — la garde réelle (timing-safe) est
// testée avec la variable d'environnement stubbée.

import { db } from "@/db";
import { GET } from "./route";

type Fn = ReturnType<typeof vi.fn>;
const dbMock = db as unknown as {
  select: Fn;
  from: Fn;
  where: Fn;
  limit: Fn;
};

const CLE_INTERNE = "cle-interne-de-test-123456789012";
const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";

const creerRequest = (entetes?: Record<string, string>, query = `?clientId=${CLIENT_ID}`): NextRequest =>
  new NextRequest(`http://localhost/api/licence/verifier${query}`, {
    method: "GET",
    headers: entetes,
  });

const requeteAutorisee = (query = `?clientId=${CLIENT_ID}`): NextRequest =>
  creerRequest({ "x-cle-interne": CLE_INTERNE }, query);

// Résout la requête 1 (abonnement via `limit`) puis, si la route en pose une
// seconde, la requête 2 (options via `where`).
function simulerReponses(abonnement: unknown, options: unknown[] = []) {
  dbMock.limit.mockResolvedValueOnce([abonnement]);
  dbMock.where.mockReturnValueOnce(dbMock).mockResolvedValueOnce(options);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("CLES_API_CLE_INTERNE", CLE_INTERNE);
  // Chaîne drizzle auto-référente par défaut (rétablie après resetAllMocks).
  dbMock.select.mockReturnValue(dbMock);
  dbMock.from.mockReturnValue(dbMock);
  dbMock.where.mockReturnValue(dbMock);
  dbMock.limit.mockReturnValue(dbMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/licence/verifier", () => {
  // --- Authentification S2S (P1-C03) ---

  it("renvoie 401 sans en-tête x-cle-interne", async () => {
    const reponse = await GET(creerRequest());

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it("renvoie 401 si la clé interne est incorrecte", async () => {
    const reponse = await GET(
      creerRequest({ "x-cle-interne": "mauvaise-cle-fausse-0000000000" }),
    );

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it("renvoie 503 si la clé interne n'est pas configurée côté registre", async () => {
    vi.stubEnv("CLES_API_CLE_INTERNE", "");

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(503);
    expect(await reponse.json()).toEqual({
      error: "Erreur de configuration serveur",
    });
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  // --- Validation de l'entrée (zod) ---

  it("renvoie 400 si clientId est absent", async () => {
    const reponse = await GET(requeteAutorisee(""));

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "clientId manquant" });
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it("renvoie 400 si clientId n'est pas un UUID", async () => {
    const reponse = await GET(requeteAutorisee("?clientId=pas-un-uuid"));

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "clientId invalide" });
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  // --- Cas métier ---

  it("renvoie 404 si aucun abonnement n'existe pour ce clientId", async () => {
    dbMock.limit.mockResolvedValueOnce([]);

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Abonnement introuvable" });
  });

  it("renvoie 403 si la licence est expirée (statut expire)", async () => {
    simulerReponses({
      clientId: CLIENT_ID,
      palier: "pro",
      statut: "expire",
      dateFin: null,
    });

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({
      error: "Licence inactive ou expirée",
      statut: "expire",
      dateFin: null,
    });
    // Aucune requête d'options : rien à activer pour une licence inactive.
    expect(dbMock.where).toHaveBeenCalledTimes(1);
  });

  it("renvoie 403 si la date de fin est passée même à statut actif", async () => {
    const dateFin = new Date(Date.now() - 24 * 60 * 60 * 1000);
    simulerReponses({
      clientId: CLIENT_ID,
      palier: "pro",
      statut: "actif",
      dateFin,
    });

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({
      error: "Licence inactive ou expirée",
      statut: "actif",
      dateFin: dateFin.toISOString(),
    });
    expect(dbMock.where).toHaveBeenCalledTimes(1);
  });

  it("renvoie 200 avec statut, palier et options pour une licence valide", async () => {
    const dateFin = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    simulerReponses(
      { clientId: CLIENT_ID, palier: "pro", statut: "actif", dateFin },
      [{ option: "portfolio_vitrine" }],
    );

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({
      statut: "actif",
      palier: "pro",
      dateFin: dateFin.toISOString(),
      options: ["portfolio_vitrine"],
    });
  });

  // --- Dégradation propre (D13) ---

  it("renvoie 503 JSON en cas d'erreur de base, sans fuite de stack", async () => {
    dbMock.limit.mockRejectedValueOnce(
      new Error("connexion refusée — détail interne"),
    );

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(503);
    const corps = await reponse.json();
    expect(corps).toEqual({
      error: "Service indisponible, réessayez plus tard.",
    });
    expect(JSON.stringify(corps)).not.toContain("connexion refusée");
  });
});
