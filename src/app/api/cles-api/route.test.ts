import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucun appel HTTP reel) ----------------

// src/lib/autorisation : verifierDroit est simule, la session n'est jamais
// verifiee pour de vrai.
vi.mock("@/lib/autorisation", () => ({
  verifierDroit: vi.fn(),
}));

// src/lib/cle-interne : la garde de cle interne registre est simulee (elle
// retourne null = configuration valide) pour eviter toute dependance a la
// variable d'environnement CLES_API_CLE_INTERNE.
vi.mock("@/lib/cle-interne", () => ({
  refuserSiCleInterneInvalide: vi.fn().mockReturnValue(null),
}));

// src/db : le proxy paresseux est simule pour eviter toute connexion Postgres.
vi.mock("@/db", () => {
  const d = {
    select: vi.fn(),
    from: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
    insert: vi.fn(),
    values: vi.fn(),
    returning: vi.fn(),
  };
  // Les methodes intermediaires de la chaine renvoient le mock lui-meme.
  const self = d;
  vi.mocked(d.select).mockReturnValue(self);
  vi.mocked(d.from).mockReturnValue(self);
  vi.mocked(d.where).mockReturnValue(self);
  vi.mocked(d.insert).mockReturnValue(self);
  vi.mocked(d.values).mockReturnValue(self);
  return { db: d };
});

import { db } from "@/db";
import { verifierDroit } from "@/lib/autorisation";
import { GET, POST } from "./route";

const CLE_INTERNE = "test-cle-interne-123456789012";
const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";

const creerRequestGet = (): NextRequest =>
  new NextRequest(`http://localhost/api/cles-api?clientId=${CLIENT_ID}`, {
    method: "GET",
    headers: { "x-cle-interne": CLE_INTERNE },
  });

const creerRequestPost = (corps: unknown): NextRequest =>
  new NextRequest("http://localhost/api/cles-api", {
    method: "POST",
    headers: {
      "x-cle-interne": CLE_INTERNE,
      "content-type": "application/json",
    },
    body: typeof corps === "string" ? corps : JSON.stringify(corps),
  });

beforeEach(() => {
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "test-session-secret-1234567890123456");
  vi.stubEnv("CLES_API_CLE_INTERNE", CLE_INTERNE);
  vi.mocked(verifierDroit).mockReturnValue(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

const dbMock = db as unknown as {
  orderBy: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  returning: ReturnType<typeof vi.fn>;
};

describe("GET /api/cles-api", () => {
  it("renvoie 401 quand il n'y a pas de session", async () => {
    vi.mocked(verifierDroit).mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await GET(creerRequestGet());

    expect(reponse.status).toBe(401);
    expect(verifierDroit).toHaveBeenCalledWith(
      expect.anything(),
      "clesApi",
      "lecture",
    );
  });

  it("renvoie 403 quand la session est presente mais sans droit", async () => {
    vi.mocked(verifierDroit).mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await GET(creerRequestGet());

    expect(reponse.status).toBe(403);
    expect(verifierDroit).toHaveBeenCalledWith(
      expect.anything(),
      "clesApi",
      "lecture",
    );
  });

  it("renvoie 200 avec la liste (vide) quand le droit de lecture est accorde", async () => {
    vi.mocked(dbMock.orderBy).mockResolvedValueOnce([]);

    const reponse = await GET(creerRequestGet());

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual([]);
    expect(verifierDroit).toHaveBeenCalledWith(
      expect.anything(),
      "clesApi",
      "lecture",
    );
  });
});

describe("POST /api/cles-api", () => {
  const corpsValide = {
    clientId: CLIENT_ID,
    nom: "Cle de test",
    scopes: ["evenements:lecture"],
  };

  it("renvoie 403 quand le droit d'ecriture manque", async () => {
    vi.mocked(verifierDroit).mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await POST(creerRequestPost(corpsValide));

    expect(reponse.status).toBe(403);
    expect(verifierDroit).toHaveBeenCalledWith(
      expect.anything(),
      "clesApi",
      "ecriture",
    );
  });

  it("renvoie 400 { error } quand le corps est invalide", async () => {
    vi.mocked(verifierDroit).mockReturnValue(null);

    const reponse = await POST(creerRequestPost({}));

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(typeof corps.error).toBe("string");
  });

  it("renvoie 201 et la cle cree quand le corps est valide", async () => {
    vi.mocked(verifierDroit).mockReturnValue(null);
    vi.mocked(dbMock.limit).mockResolvedValueOnce([{ id: CLIENT_ID }]);
    vi.mocked(dbMock.returning).mockResolvedValueOnce([
      {
        id: "11111111-1111-1111-1111-111111111111",
        nom: "Cle de test",
        scopes: ["evenements:lecture"],
        createdAt: "2026-12-29T00:00:00.000Z",
      },
    ]);

    const reponse = await POST(creerRequestPost(corpsValide));

    expect(reponse.status).toBe(201);
    const corps = await reponse.json();
    expect(corps).toMatchObject({
      id: "11111111-1111-1111-1111-111111111111",
      nom: "Cle de test",
      scopes: ["evenements:lecture"],
    });
    expect(corps).toHaveProperty("secret");
    expect(typeof corps.secret).toBe("string");
  });
});
