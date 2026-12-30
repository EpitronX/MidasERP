import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucune session verifiee pour de vrai) ---

// src/lib/autorisation : obtenirSession et verifierDroit sont simules,
// la session n'est jamais verifiee pour de vrai.
vi.mock("@/lib/autorisation", () => ({
  obtenirSession: vi.fn(),
  verifierDroit: vi.fn(),
}));

// src/db : le proxy paresseux est simule pour eviter toute connexion Postgres.
// La chaine select().from().innerJoin().where().orderBy().limit() renvoie le
// mock lui-meme jusqu'a limit, dont la resolution est controlee par test.
vi.mock("@/db", () => {
  const d = {
    select: vi.fn(),
    from: vi.fn(),
    innerJoin: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
  };
  // Les methodes intermediaires de la chaine renvoient le mock lui-meme.
  const self = d;
  vi.mocked(d.select).mockReturnValue(self);
  vi.mocked(d.from).mockReturnValue(self);
  vi.mocked(d.innerJoin).mockReturnValue(self);
  vi.mocked(d.where).mockReturnValue(self);
  vi.mocked(d.orderBy).mockReturnValue(self);
  return { db: d };
});

import { db } from "@/db";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { GET } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);
const obtenirSessionMock = vi.mocked(obtenirSession);

const dbMock = db as unknown as {
  select: ReturnType<typeof vi.fn>;
  from: ReturnType<typeof vi.fn>;
  innerJoin: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  orderBy: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
};

const ID_UTILISATEUR = "11111111-1111-1111-1111-111111111111";
const session = {
  userId: ID_UTILISATEUR,
  role: "administrateur",
  expiresAt: Date.now() + 1000 * 60 * 60 * 12,
};

const creerRequest = (): NextRequest =>
  new NextRequest("http://localhost/api/chatter/mentions", {
    method: "GET",
  });

beforeEach(() => {
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "test-session-secret-1234567890123456");
  // Defaut : session presente et droit de lecture accorde.
  obtenirSessionMock.mockReturnValue(session);
  verifierDroitMock.mockReturnValue(null);
  vi.mocked(dbMock.limit).mockResolvedValue([]);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("GET /api/chatter/mentions", () => {
  it("renvoie 401 quand il n'y a pas de session", async () => {
    obtenirSessionMock.mockReturnValue(null);

    const reponse = await GET(creerRequest());

    expect(reponse.status).toBe(401);
    expect(obtenirSessionMock).toHaveBeenCalledWith(expect.anything());
    // verifierDroit n'est pas appele : le refus intervient avant.
    expect(verifierDroitMock).not.toHaveBeenCalled();
  });

  it("renvoie 403 quand la session est presente mais sans droit de lecture", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await GET(creerRequest());

    expect(reponse.status).toBe(403);
    expect(obtenirSessionMock).toHaveBeenCalledWith(expect.anything());
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "chatterMentions",
      "lecture",
    );
    // Aucune requete DB n'est lancee en cas de refus.
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it("renvoie 200 avec la liste vide quand le droit de lecture est accorde", async () => {
    vi.mocked(dbMock.limit).mockResolvedValueOnce([]);

    const reponse = await GET(creerRequest());

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual([]);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "chatterMentions",
      "lecture",
    );
    expect(dbMock.limit).toHaveBeenCalled();
  });
});
