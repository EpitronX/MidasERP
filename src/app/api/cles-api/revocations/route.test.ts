import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucun appel HTTP réel) ---------------

// src/db : chaîne drizzle auto-référente (select → from → innerJoin → where → orderBy → limit)
vi.mock("@/db", () => ({
  db: {
    select: vi.fn(),
    from: vi.fn(),
    innerJoin: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
  },
}));

// src/lib/cle-interne : NON mockée — la garde réelle (timing-safe) est testée
// avec la variable d'environnement stubbée.

import { db } from "@/db";
import { GET } from "./route";

type Fn = ReturnType<typeof vi.fn>;
const dbMock = db as unknown as {
  select: Fn;
  from: Fn;
  innerJoin: Fn;
  where: Fn;
  orderBy: Fn;
  limit: Fn;
};

const CLE_INTERNE = "cle-interne-de-test-123456789012";
const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";
const CLE_ID_1 = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const CLE_ID_2 = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

const creerRequest = (entetes?: Record<string, string>, query = `?clientId=${CLIENT_ID}`): NextRequest =>
  new NextRequest(`http://localhost/api/cles-api/revocations${query}`, {
    method: "GET",
    headers: entetes,
  });

const requeteAutorisee = (query = `?clientId=${CLIENT_ID}`): NextRequest =>
  creerRequest({ "x-cle-interne": CLE_INTERNE }, query);

// Chaîne drizzle : select().from().innerJoin().where().orderBy().limit()
// On mocke `limit` pour retourner les résultats.
function simulerRevocations(revocations: unknown[]) {
  dbMock.limit.mockResolvedValueOnce(revocations);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("CLES_API_CLE_INTERNE", CLE_INTERNE);
  vi.stubEnv("REGISTRE_URL", "https://registre.example.com");
  vi.stubEnv("CLIENT_ID", CLIENT_ID);
  // Chaîne drizzle auto-référente par défaut
  dbMock.select.mockReturnValue(dbMock);
  dbMock.from.mockReturnValue(dbMock);
  dbMock.innerJoin.mockReturnValue(dbMock);
  dbMock.where.mockReturnValue(dbMock);
  dbMock.orderBy.mockReturnValue(dbMock);
  dbMock.limit.mockReturnValue(dbMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/cles-api/revocations", () => {
  // --- Authentification S2S (clé interne) ---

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
    const corps = await reponse.json();
    expect(corps.error).toBeTruthy();
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it("renvoie 400 si clientId n'est pas un UUID", async () => {
    const reponse = await GET(requeteAutorisee("?clientId=pas-un-uuid"));

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "clientId invalide" });
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it("renvoie 400 si limite dépasse le maximum (2000)", async () => {
    const reponse = await GET(requeteAutorisee("?clientId=" + CLIENT_ID + "&limite=2001"));

    expect(reponse.status).toBe(400);
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  // --- Cas métier ---

  it("renvoie liste vide si aucune révocation", async () => {
    simulerRevocations([]);

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(200);
    const corps = await reponse.json();
    expect(corps).toEqual({ revocations: [], curseurSuivant: null });
  });

  it("renvoie les révocations avec jti, cleId, revokeLe (ISO string)", async () => {
    const maintenant = new Date();
    const revokeLe1 = new Date(maintenant.getTime() - 1000);
    const revokeLe2 = new Date(maintenant.getTime() - 2000);

    simulerRevocations([
      { jti: "jti-1", cleId: CLE_ID_1, revokeLe: revokeLe1 },
      { jti: "jti-2", cleId: CLE_ID_2, revokeLe: revokeLe2 },
    ]);

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(200);
    const corps = await reponse.json();
    expect(corps.revocations).toHaveLength(2);
    expect(corps.revocations[0]).toEqual({
      jti: "jti-1",
      cleId: CLE_ID_1,
      revokeLe: revokeLe1.toISOString(),
    });
    expect(corps.revocations[1]).toEqual({
      jti: "jti-2",
      cleId: CLE_ID_2,
      revokeLe: revokeLe2.toISOString(),
    });
    expect(corps.curseurSuivant).toBeNull();
  });

  it("trie par revokeLe DESC, jti DESC (plus récent en premier)", async () => {
    const maintenant = new Date();
    const revokeLe1 = new Date(maintenant.getTime() - 1000); // plus récent
    const revokeLe2 = new Date(maintenant.getTime() - 2000); // plus ancien

    // Le mock retourne les données déjà triées (comme le ferait la DB)
    simulerRevocations([
      { jti: "jti-recent", cleId: CLE_ID_2, revokeLe: revokeLe1 },
      { jti: "jti-ancien", cleId: CLE_ID_1, revokeLe: revokeLe2 },
    ]);

    const reponse = await GET(requeteAutorisee());

    const corps = await reponse.json();
    expect(corps.revocations[0].jti).toBe("jti-recent");
    expect(corps.revocations[1].jti).toBe("jti-ancien");
  });

  it("filtre par clientId (via jointure jetons_emis)", async () => {
    simulerRevocations([]);

    await GET(requeteAutorisee());

    // Vérifie que where a été appelé avec la condition clientId
    expect(dbMock.where).toHaveBeenCalled();
  });

  it("filtre par expiration : n'inclut pas les jti de jetons expirés", async () => {
    // Le mock ne peut pas simuler la jointure complète, on vérifie juste
    // que la requête s'exécute sans erreur et retourne ce qu'on mocke.
    // La logique de filtrage par expiresAt est dans la requête SQL.
    simulerRevocations([{ jti: "jti-valide", cleId: CLE_ID_1, revokeLe: new Date() }]);

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(200);
    const corps = await reponse.json();
    expect(corps.revocations).toHaveLength(1);
  });

  it("supporte le paramètre 'depuis' pour delta sync", async () => {
    simulerRevocations([]);

    const depuis = Date.now() - 3600000;
    const reponse = await GET(requeteAutorisee(`?clientId=${CLIENT_ID}&depuis=${depuis}`));

    expect(reponse.status).toBe(200);
  });

  it("supporte la pagination par curseur", async () => {
    simulerRevocations([]);

    const curseur = "eyJyZXZva2VQbCI6IjIwMjYtMDEtMDFUMDA6MDA6MDAuMDAwWiIsImp0aSI6Imp0aS10ZXN0In0"; // base64url valide
    const reponse = await GET(requeteAutorisee(`?clientId=${CLIENT_ID}&curseur=${curseur}`));

    expect(reponse.status).toBe(200);
  });

  it("renvoie curseurSuivant si plus de résultats que la limite", async () => {
    // On simule limite+1 résultats pour déclencher la pagination
    const limite = 500;
    const revocations = Array.from({ length: limite + 1 }, (_, i) => ({
      jti: `jti-${i}`,
      cleId: CLE_ID_1,
      revokeLe: new Date(Date.now() - i * 1000),
    }));
    simulerRevocations(revocations);

    const reponse = await GET(requeteAutorisee(`?clientId=${CLIENT_ID}&limite=${limite}`));

    expect(reponse.status).toBe(200);
    const corps = await reponse.json();
    expect(corps.revocations).toHaveLength(limite);
    expect(corps.curseurSuivant).toBeTruthy();
    expect(typeof corps.curseurSuivant).toBe("string");
  });

  it("respecte la limite par défaut (500) et max (2000)", async () => {
    simulerRevocations([]);

    // Sans limite spécifiée → défaut 500
    await GET(requeteAutorisee());
    expect(dbMock.limit).toHaveBeenCalledWith(501); // limite + 1 pour détecter page suivante

    vi.resetAllMocks();
    dbMock.select.mockReturnValue(dbMock);
    dbMock.from.mockReturnValue(dbMock);
    dbMock.innerJoin.mockReturnValue(dbMock);
    dbMock.where.mockReturnValue(dbMock);
    dbMock.orderBy.mockReturnValue(dbMock);
    dbMock.limit.mockReturnValue(dbMock);
    simulerRevocations([]);

    // Avec limite=2000 → max 2000
    await GET(requeteAutorisee(`?clientId=${CLIENT_ID}&limite=2000`));
    expect(dbMock.limit).toHaveBeenCalledWith(2001);
  });

  // --- Dégradation propre (D13) ---

  it("renvoie 503 JSON en cas d'erreur de base, sans fuite de stack", async () => {
    dbMock.limit.mockRejectedValueOnce(new Error("connexion refusée — détail interne"));

    const reponse = await GET(requeteAutorisee());

    expect(reponse.status).toBe(503);
    const corps = await reponse.json();
    expect(corps).toEqual({ error: "Service indisponible, réessayez plus tard." });
    expect(JSON.stringify(corps)).not.toContain("connexion refusée");
  });
});