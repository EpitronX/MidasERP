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
// La chaine update().set().where() est controlee par test.
vi.mock("@/db", () => ({
  db: {
    update: vi.fn(),
  },
}));

import { db } from "@/db";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { POST } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);
const obtenirSessionMock = vi.mocked(obtenirSession);

const dbMock = db as unknown as {
  update: ReturnType<typeof vi.fn>;
};

const ID_MENTION = "11111111-1111-1111-1111-111111111111";
const ID_UTILISATEUR = "22222222-2222-2222-2222-222222222222";
const session = {
  userId: ID_UTILISATEUR,
  role: "administrateur",
  expiresAt: Date.now() + 1000 * 60 * 60 * 12,
};

const creerRequest = (): NextRequest =>
  new NextRequest(`http://localhost/api/chatter/mentions/${ID_MENTION}/lu`, {
    method: "POST",
  });

const params = (): { params: Promise<{ id: string }> } =>
  ({
    params: Promise.resolve({ id: ID_MENTION }),
  }) as { params: Promise<{ id: string }> };

beforeEach(() => {
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "test-session-secret-1234567890123456");
  // Defaut : session presente et droit d'ecriture accorde.
  obtenirSessionMock.mockReturnValue(session);
  verifierDroitMock.mockReturnValue(null);
  // Defaut : la mise a jour DB reussit.
  const returningMock = vi
    .fn()
    .mockResolvedValue([{ id: ID_MENTION, luLe: expect.anything() }]);
  const whereMock = vi.fn().mockReturnValue({ returning: returningMock });
  const setMock = vi.fn().mockReturnValue({ where: whereMock });
  vi.mocked(dbMock.update).mockReturnValue({ set: setMock });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("POST /api/chatter/mentions/[id]/lu", () => {
  it("renvoie 401 quand il n'y a pas de session", async () => {
    obtenirSessionMock.mockReturnValue(null);

    const reponse = await POST(creerRequest(), params());

    expect(reponse.status).toBe(401);
    expect(obtenirSessionMock).toHaveBeenCalledWith(expect.anything());
    // verifierDroit n'est pas appele : le refus intervient avant.
    expect(verifierDroitMock).not.toHaveBeenCalled();
  });

  it("renvoie 403 quand la session est presente mais sans droit d'ecriture", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await POST(creerRequest(), params());

    expect(reponse.status).toBe(403);
    expect(obtenirSessionMock).toHaveBeenCalledWith(expect.anything());
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "chatterMentions",
      "ecriture",
    );
    // Aucune mise a jour DB n'est lancee en cas de refus.
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it("renvoie 204 quand le droit est accorde et la mise a jour reussit", async () => {
    const reponse = await POST(creerRequest(), params());

    expect(reponse.status).toBe(204);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "chatterMentions",
      "ecriture",
    );
    expect(dbMock.update).toHaveBeenCalled();
  });

  it("renvoie 404 quand la mention est introuvable", async () => {
    // Zero ligne mise a jour : la mention n'existe pas (ou n'appartient pas a l'utilisateur).
    const returningMock = vi.fn().mockResolvedValue([]);
    const whereMock = vi.fn().mockReturnValue({ returning: returningMock });
    const setMock = vi.fn().mockReturnValue({ where: whereMock });
    vi.mocked(dbMock.update).mockReturnValue({ set: setMock });

    const reponse = await POST(creerRequest(), params());

    expect(reponse.status).toBe(404);
  });
});
