import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucun appel HTTP réel) ---------------
// On utilise le pattern vi.hoisted (comme src/lib/limiteur.test.ts) pour créer
// les mocks AVANT le vi.mock, puis on configure le chaînage select/from/where/limit
// et insert/values/onConflictDoUpdate. Le même mock db sert à la fois au limiteur
// de clés API (rate_limit_counters) et aux requêtes métier (abonnements/options).
const {
  mockSelect,
  mockFrom,
  mockWhere,
  mockLimit,
  mockInsert,
  mockValues,
  mockOnConflictDoUpdate,
  mockDelete,
} = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockFrom: vi.fn(),
  mockWhere: vi.fn(),
  mockLimit: vi.fn(),
  mockInsert: vi.fn(),
  mockValues: vi.fn(),
  mockOnConflictDoUpdate: vi.fn(),
  mockDelete: vi.fn(),
}));

// Chaînage select → from → where → limit (utilisé par le limiteur ET les requêtes métier)
vi.mocked(mockSelect).mockReturnValue({ from: mockFrom });
vi.mocked(mockFrom).mockReturnValue({ where: mockWhere });
vi.mocked(mockWhere).mockReturnValue({ limit: mockLimit });
// Par défaut, limit renvoie [] (pas de ligne) — le limiteur passe, l'abonnement renvoie 404
vi.mocked(mockLimit).mockResolvedValue([]);

// Chaînage insert → values → onConflictDoUpdate (pour enregistrerRequeteCleApi)
vi.mocked(mockInsert).mockReturnValue({ values: mockValues });
vi.mocked(mockValues).mockReturnValue({ onConflictDoUpdate: mockOnConflictDoUpdate });
vi.mocked(mockOnConflictDoUpdate).mockResolvedValue(undefined);

// Chaînage delete → where (pour reinitialiserCleApi, pas utilisé ici mais mocké)
const mockDeleteWhere = vi.fn().mockResolvedValue(undefined);
vi.mocked(mockDelete).mockReturnValue({ where: mockDeleteWhere });

vi.mock("@/db", () => ({
  db: {
    select: mockSelect,
    insert: mockInsert,
    delete: mockDelete,
  },
}));

// src/lib/cle-interne : NON mockée — la garde réelle (timing-safe) est
// testée avec la variable d'environnement stubbée.

import { GET } from "./route";

const CLE_INTERNE = "cle-interne-de-test-123456789012";
const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";

const creerRequest = (entetes?: Record<string, string>, query = `?clientId=${CLIENT_ID}`): NextRequest =>
  new NextRequest(`http://localhost/api/licence/verifier${query}`, {
    method: "GET",
    headers: entetes,
  });

const requeteAutorisee = (query = `?clientId=${CLIENT_ID}`): NextRequest =>
  creerRequest({ "x-cle-interne": CLE_INTERNE }, query);

// Configure les réponses pour la séquence complète :
// 1. nettoyerSiExpire : limit → []
// 2. estLimiteCleApi : limit → []
// 3. Abonnement : limit → [abonnement] (ou [] si abonnement est null/undefined)
// 4. Options (optionnel) : where → options (via thenable sur la chaîne)
function configurerReponsesMetier(abonnement: unknown, options: unknown[] = []) {
  // Les 3 premiers appels à limit : 2 pour le limiteur, 1 pour l'abonnement
  mockLimit
    .mockResolvedValueOnce([])                          // 1. nettoyerSiExpire
    .mockResolvedValueOnce([])                          // 2. estLimiteCleApi
    .mockResolvedValueOnce(abonnement ? [abonnement] : []); // 3. Abonnement

  // Pour options : la chaîne select/from/where est réutilisée.
  // On fait en sorte que where renvoie un thenable qui résout vers options.
  const chaineOptions = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue(options),
    limit: vi.fn(),
    then: (onFulfilled?: (v: unknown[]) => unknown) =>
      Promise.resolve(options).then(onFulfilled),
  };
  let nbSelect = 0;
  mockSelect.mockImplementation(() => {
    nbSelect++;
    // 1er select: nettoyerSiExpire, 2e: estLimiteCleApi, 3e: abonnement, 4e: options
    if (nbSelect >= 4) return chaineOptions;
    return { from: mockFrom }; // Chaîne standard pour les 3 premiers
  });
}

// Pour les tests de validation (clientId absent/invalide) : seul le limiteur s'exécute
function configurerLimiteurSeul() {
  // Les 2 premiers limit renvoient [] (limiteur), l'insert passe (défaut).
  // Pas d'abonnement car la validation zod bloque avant.
  mockSelect.mockImplementation(() => ({ from: mockFrom }));
  mockLimit
    .mockResolvedValueOnce([])  // 1. nettoyerSiExpire
    .mockResolvedValueOnce([]); // 2. estLimiteCleApi
  mockOnConflictDoUpdate.mockResolvedValue(undefined);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CLES_API_CLE_INTERNE", CLE_INTERNE);
  // Défauts : limiteur passe, insert passe, delete passe
  mockLimit.mockResolvedValue([]);
  mockOnConflictDoUpdate.mockResolvedValue(undefined);
  mockDeleteWhere.mockResolvedValue(undefined);
  mockSelect.mockImplementation(() => ({ from: mockFrom }));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/licence/verifier", () => {
  // --- Authentification S2S (P1-C03) ---
  // Ces tests échouent AVANT le limiteur (garde S2S), donc select n'est pas appelé.

  it("renvoie 401 sans en-tête x-cle-interne", async () => {
    const reponse = await GET(creerRequest());

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(mockSelect).not.toHaveBeenCalled();
  });

  it("renvoie 401 si la clé interne est incorrecte", async () => {
    const reponse = await GET(
      creerRequest({ "x-cle-interne": "mauvaise-cle-fausse-0000000000" }),
    );

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(mockSelect).not.toHaveBeenCalled();
  });

  it("renvoie 503 si la clé interne n'est pas configurée côté registre", async () => {
    vi.stubEnv("CLES_API_CLE_INTERNE", "");

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(503);
    expect(await reponse.json()).toEqual({
      error: "Erreur de configuration serveur",
    });
    expect(mockSelect).not.toHaveBeenCalled();
  });

  // --- Validation de l'entrée (zod) ---
  // Ces tests passent le garde S2S, donc le limiteur est appelé.
  // On configure le limiteur pour qu'il passe, puis on vérifie que la validation
  // zod renvoie 400 AVANT toute requête abonnement.

  it("renvoie 400 si clientId est absent", async () => {
    configurerLimiteurSeul();
    const reponse = await GET(requeteAutorisee(""));

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "clientId manquant" });
  });

  it("renvoie 400 si clientId n'est pas un UUID", async () => {
    configurerLimiteurSeul();
    const reponse = await GET(requeteAutorisee("?clientId=pas-un-uuid"));

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "clientId invalide" });
  });

  // --- Cas métier ---
  // Pour ces tests, on configure la séquence complète DB (limiteur + métier).

  it("renvoie 404 si aucun abonnement n'existe pour ce clientId", async () => {
    configurerReponsesMetier(null);

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Abonnement introuvable" });
  });

  it("renvoie 403 si la licence est expirée (statut expire)", async () => {
    configurerReponsesMetier({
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
  });

  it("renvoie 403 si la date de fin est passée même à statut actif", async () => {
    const dateFin = new Date(Date.now() - 24 * 60 * 60 * 1000);
    configurerReponsesMetier({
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
  });

  it("renvoie 200 avec statut, palier et options pour une licence valide", async () => {
    const dateFin = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    configurerReponsesMetier(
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
    // Configuration manuelle : limiteur passe (2 limit → []), puis abonnement échoue (3e limit → erreur)
    mockLimit
      .mockResolvedValueOnce([])  // 1. nettoyerSiExpire
      .mockResolvedValueOnce([])  // 2. estLimiteCleApi
      .mockImplementationOnce(() => Promise.reject(new Error("connexion refusée — détail interne"))); // 3. Abonnement
    mockSelect.mockImplementation(() => ({ from: mockFrom }));
    mockOnConflictDoUpdate.mockResolvedValue(undefined);

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(503);
    const corps = await reponse.json();
    expect(corps).toEqual({
      error: "Service indisponible, réessayez plus tard.",
    });
    expect(JSON.stringify(corps)).not.toContain("connexion refusée");
  });
});
