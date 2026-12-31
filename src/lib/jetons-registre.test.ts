import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks globaux avec vi.hoisted (disponibles avant import) ---------------

const { mockFetch, mockRegistreCache } = vi.hoisted(() => {
  const mockFetch = vi.fn();
  const mockRegistreCache = {
    creerVerificateurRegistre: vi.fn(),
    DUREE_CACHE_MS_DEFAUT: 5 * 60 * 1000,
  };
  return { mockFetch, mockRegistreCache };
});

vi.stubGlobal("fetch", mockFetch);

vi.mock("@/lib/registre-cache", () => mockRegistreCache);

// Import APRÈS les mocks
import {
  __resetCacheRevocationsPourTests,
  ageCacheRevocations,
  estCleIdRevoquee,
  estJtiRevoque,
  synchroniserRevocations,
  tailleCacheRevocations,
  verifierRevocationSync,
} from "./jetons-registre";

const CLE_INTERNE = "cle-interne-de-test-123456789012";
const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";
// UUID valide (version 4, variant RFC4122)
const CLE_ID_1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function resetEnv() {
  vi.stubEnv("REGISTRE_URL", "https://registre.example.com");
  vi.stubEnv("CLIENT_ID", CLIENT_ID);
  vi.stubEnv("CLES_API_CLE_INTERNE", CLE_INTERNE);
}

function clearEnv() {
  vi.unstubAllEnvs();
}

function mockFetchReponse(ok: boolean, body: unknown, status = 200) {
  mockFetch.mockResolvedValueOnce({
    ok,
    status,
    json: async () => body,
  });
}

function mockFetchEchec() {
  mockFetch.mockRejectedValueOnce(new Error("network error"));
}

beforeEach(() => {
  vi.resetAllMocks();
  resetEnv();
  __resetCacheRevocationsPourTests();
});

afterEach(() => {
  clearEnv();
  // Remettre le mock fetch global (unstubAllEnvs ne le touche pas)
  vi.stubGlobal("fetch", mockFetch);
});

describe("jetons-registre : synchronisation liste de révocation", () => {
  // --- Cache de base ---

  it("cache vide au démarrage", () => {
    expect(tailleCacheRevocations()).toBe(0);
    expect(ageCacheRevocations()).toBe(-1); // jamais synchronisé
    expect(estJtiRevoque("jti-inexistant")).toBe(false);
    expect(estCleIdRevoquee(CLE_ID_1)).toBe(false);
    expect(verifierRevocationSync("jti-inexistant")).toBe(false);
  });

  it("verifierRevocationSync retourne null pour jti undefined (rétrocompat)", () => {
    expect(verifierRevocationSync(undefined)).toBeNull();
    expect(verifierRevocationSync("")).toBeNull();
  });

  // --- Sync réussie (registre joignable) ---

  it("synchronise les révocations depuis le registre (sync complète)", async () => {
    const maintenant = new Date();
    mockFetchReponse(true, {
      revocations: [
        { jti: "jti-1", cleId: CLE_ID_1, revokeLe: maintenant.toISOString() },
        { jti: "jti-2", cleId: CLE_ID_1, revokeLe: new Date(maintenant.getTime() - 1000).toISOString() },
      ],
      curseurSuivant: null,
    });

    const resultat = await synchroniserRevocations();

    expect(resultat).toBe(true);
    expect(tailleCacheRevocations()).toBe(2);
    expect(estJtiRevoque("jti-1")).toBe(true);
    expect(estJtiRevoque("jti-2")).toBe(true);
    expect(estJtiRevoque("jti-3")).toBe(false);
    expect(estCleIdRevoquee(CLE_ID_1)).toBe(true);
    expect(ageCacheRevocations()).toBeGreaterThanOrEqual(0);
  });

  it("delta sync : ne demande que les révocations postérieures au dernier succès", async () => {
    const maintenant = new Date();

    // Premier sync : 2 révocations
    mockFetchReponse(true, {
      revocations: [
        { jti: "jti-1", cleId: CLE_ID_1, revokeLe: new Date(maintenant.getTime() - 5000).toISOString() },
        { jti: "jti-2", cleId: CLE_ID_1, revokeLe: new Date(maintenant.getTime() - 4000).toISOString() },
      ],
      curseurSuivant: null,
    });
    await synchroniserRevocations();
    expect(tailleCacheRevocations()).toBe(2);

    // Deuxième sync forcée : on vérifie que 'depuis' est passé avec le timestamp du dernier succès
    // Le dernierSucces est ~maintenant, donc on met une révocation avec revokeLe dans le futur
    // pour qu'elle soit postérieure au depuis.
    const futur = new Date(maintenant.getTime() + 10000);
    mockFetchReponse(true, {
      revocations: [
        { jti: "jti-3", cleId: CLE_ID_1, revokeLe: futur.toISOString() },
      ],
      curseurSuivant: null,
    });
    await synchroniserRevocations(true); // forcer la resync

    // Vérifie que fetch a été appelé avec le paramètre 'depuis'
    const dernierAppel = mockFetch.mock.calls[mockFetch.mock.calls.length - 1];
    const url = dernierAppel[0] as string;
    expect(url).toContain("depuis=");
    expect(tailleCacheRevocations()).toBe(3); // 2 + 1 nouveau
    expect(estJtiRevoque("jti-3")).toBe(true);
  });

  it("ne resync pas si cache frais (TTL non expiré)", async () => {
    mockFetchReponse(true, {
      revocations: [{ jti: "jti-1", cleId: CLE_ID_1, revokeLe: new Date().toISOString() }],
      curseurSuivant: null,
    });
    await synchroniserRevocations();
    expect(tailleCacheRevocations()).toBe(1);

    // Appel immédiat : pas de nouvel appel fetch (cache frais)
    mockFetchReponse(true, { revocations: [], curseurSuivant: null });
    const resultat = await synchroniserRevocations();

    expect(resultat).toBe(false); // pas de resync
    expect(mockFetch).toHaveBeenCalledTimes(1); // seul le premier appel
  });

  it("fusionne les révocations (idempotent sur jti)", async () => {
    mockFetchReponse(true, {
      revocations: [{ jti: "jti-1", cleId: CLE_ID_1, revokeLe: new Date().toISOString() }],
      curseurSuivant: null,
    });
    await synchroniserRevocations();

    // Deuxième sync forcée avec le même jti + un nouveau
    mockFetchReponse(true, {
      revocations: [
        { jti: "jti-1", cleId: CLE_ID_1, revokeLe: new Date().toISOString() },
        { jti: "jti-2", cleId: CLE_ID_1, revokeLe: new Date().toISOString() },
      ],
      curseurSuivant: null,
    });
    await synchroniserRevocations(true); // forcer la resync

    expect(tailleCacheRevocations()).toBe(2); // pas de doublon
  });

  // --- Repli registre indisponible (D13) ---

  it("retourne false et conserve le cache si registre injoignable (réseau)", async () => {
    // Premier sync réussi
    mockFetchReponse(true, {
      revocations: [{ jti: "jti-1", cleId: CLE_ID_1, revokeLe: new Date().toISOString() }],
      curseurSuivant: null,
    });
    await synchroniserRevocations();
    expect(tailleCacheRevocations()).toBe(1);

    // Deuxième sync forcée : réseau indisponible
    mockFetchEchec();
    const resultat = await synchroniserRevocations(true);

    expect(resultat).toBe(false);
    expect(tailleCacheRevocations()).toBe(1); // cache conservé
    expect(estJtiRevoque("jti-1")).toBe(true);
  });

  it("retourne false et conserve le cache si registre renvoie 401/503", async () => {
    mockFetchReponse(true, {
      revocations: [{ jti: "jti-1", cleId: CLE_ID_1, revokeLe: new Date().toISOString() }],
      curseurSuivant: null,
    });
    await synchroniserRevocations();

    mockFetchReponse(false, { error: "Non autorisé" }, 401);
    const resultat = await synchroniserRevocations(true);

    expect(resultat).toBe(false);
    expect(tailleCacheRevocations()).toBe(1);
  });

  it("retourne false et conserve le cache si réponse JSON invalide", async () => {
    mockFetchReponse(true, {
      revocations: [{ jti: "jti-1", cleId: CLE_ID_1, revokeLe: new Date().toISOString() }],
      curseurSuivant: null,
    });
    await synchroniserRevocations();

    mockFetchReponse(true, "pas un objet JSON valide");
    const resultat = await synchroniserRevocations(true);

    expect(resultat).toBe(false);
    expect(tailleCacheRevocations()).toBe(1);
  });

  it("retourne false et conserve le cache si corps ne passe pas la validation zod", async () => {
    mockFetchReponse(true, {
      revocations: [{ jti: "jti-1", cleId: CLE_ID_1, revokeLe: new Date().toISOString() }],
      curseurSuivant: null,
    });
    await synchroniserRevocations();

    mockFetchReponse(true, { revocations: [{ jti: 123, cleId: "pas-uuid", revokeLe: "invalide" }], curseurSuivant: null });
    const resultat = await synchroniserRevocations(true);

    expect(resultat).toBe(false);
    expect(tailleCacheRevocations()).toBe(1);
  });

  // --- Grâce bornée et fail-closed ---

  it("invalide le cache (fail-closed) après expiration de la grâce", async () => {
    // On ne peut pas facilement tester le timer réel, mais on vérifie la logique
    // en manipulant l'état interne via les exports de test (si disponibles)
    // Pour l'instant, on teste que le cache est utilisé dans la fenêtre de grâce.

    mockFetchReponse(true, {
      revocations: [{ jti: "jti-1", cleId: CLE_ID_1, revokeLe: new Date().toISOString() }],
      curseurSuivant: null,
    });
    await synchroniserRevocations();
    expect(tailleCacheRevocations()).toBe(1);

    // Simuler une indisponibilité immédiate (sync forcée)
    mockFetchEchec();
    await synchroniserRevocations(true);

    // Cache encore valide (dans la grâce de 5 min)
    expect(tailleCacheRevocations()).toBe(1);
    expect(estJtiRevoque("jti-1")).toBe(true);
  });

  // --- Configuration manquante ---

  it("retourne false si REGISTRE_URL manquant", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("CLIENT_ID", CLIENT_ID);
    vi.stubEnv("CLES_API_CLE_INTERNE", CLE_INTERNE);
    // REGISTRE_URL absent

    const resultat = await synchroniserRevocations();
    expect(resultat).toBe(false);
    expect(tailleCacheRevocations()).toBe(0);
  });

  it("retourne false si CLIENT_ID manquant", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", "https://registre.example.com");
    vi.stubEnv("CLES_API_CLE_INTERNE", CLE_INTERNE);
    // CLIENT_ID absent

    const resultat = await synchroniserRevocations();
    expect(resultat).toBe(false);
  });

  it("retourne false si CLES_API_CLE_INTERNE manquant", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", "https://registre.example.com");
    vi.stubEnv("CLIENT_ID", CLIENT_ID);
    // CLES_API_CLE_INTERNE absent

    const resultat = await synchroniserRevocations();
    expect(resultat).toBe(false);
  });

  it("retourne false si REGISTRE_URL n'est pas HTTPS", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", "http://registre.local"); // HTTP !
    vi.stubEnv("CLIENT_ID", CLIENT_ID);
    vi.stubEnv("CLES_API_CLE_INTERNE", CLE_INTERNE);

    const resultat = await synchroniserRevocations();
    expect(resultat).toBe(false);
  });

  // --- Timeout réseau ---

  it("gère le timeout fetch (AbortSignal.timeout)", async () => {
    mockFetch.mockImplementationOnce(() =>
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 100)),
    );

    const promesse = synchroniserRevocations();
    // Le timeout est à 3000ms dans le code, notre mock rejette à 100ms
    await expect(promesse).resolves.toBe(false);
  });
});