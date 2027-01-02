import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucune session reelle) ----------------

// src/db : le proxy paresseux est simule pour eviter toute connexion Postgres.
// La chaine update().set().where().returning() renvoie le mock lui-meme jusqu'a
// returning, dont la resolution est controlee par test.
vi.mock("@/db", () => {
  const d = {
    update: vi.fn(),
    set: vi.fn(),
    where: vi.fn(),
    returning: vi.fn(),
  };
  // Les methodes intermediaires de la chaine renvoient le mock lui-meme.
  const self = d;
  vi.mocked(d.update).mockReturnValue(self);
  vi.mocked(d.set).mockReturnValue(self);
  vi.mocked(d.where).mockReturnValue(self);
  return { db: d };
});

// src/lib/cle-interne : la garde de cle interne registre est simulee (elle
// retourne null = configuration valide) pour eviter toute dependance a la
// variable d'environnement CLES_API_CLE_INTERNE.
vi.mock("@/lib/cle-interne", () => ({
  refuserSiCleInterneInvalide: vi.fn().mockReturnValue(null),
}));

// src/lib/autorisation : verifierDroit est simule, la session n'est jamais
// verifiee pour de vrai.
vi.mock("@/lib/autorisation", () => ({
  verifierDroit: vi.fn(),
}));

import { db } from "@/db";
import { verifierDroit } from "@/lib/autorisation";
import { PATCH } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);

// db est cast en forme de mock (shape avec des vi.fn) pour eviter que
// TypeScript n'infere le type reels de PostgresJsDatabase sur la chaine
// update().set().where().returning().
const dbMock = db as unknown as {
  update: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  returning: ReturnType<typeof vi.fn>;
};

const dbUpdateMock = vi.mocked(dbMock.update);
const dbReturningMock = vi.mocked(dbMock.returning);

const CLE_INTERNE = "test-cle-interne-123456789012";
const ID_CLE = "11111111-1111-1111-1111-111111111111";
const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";

const creerRequestPatch = (corps: unknown): NextRequest =>
  new NextRequest(`http://localhost/api/cles-api/${ID_CLE}`, {
    method: "PATCH",
    headers: {
      "x-cle-interne": CLE_INTERNE,
      "content-type": "application/json",
    },
    body: typeof corps === "string" ? corps : JSON.stringify(corps),
  });

const params = { params: Promise.resolve({ id: ID_CLE }) };

beforeEach(() => {
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "test-session-secret-1234567890123456");
  vi.stubEnv("CLES_API_CLE_INTERNE", CLE_INTERNE);
  // Defaut : droit d'ecriture accorde, returning vide.
  dbReturningMock.mockResolvedValue([]);
  verifierDroitMock.mockReturnValue(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("PATCH /api/cles-api/[id] (revocation)", () => {
  const corpsValide = { clientId: CLIENT_ID };

  it("renvoie 401 quand il n'y a pas de session", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await PATCH(creerRequestPatch(corpsValide), params);

    expect(reponse.status).toBe(401);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "clesApi",
      "ecriture",
    );
    expect(dbUpdateMock).not.toHaveBeenCalled();
  });

  it("renvoie 403 quand la session est presente mais sans droit", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await PATCH(creerRequestPatch(corpsValide), params);

    expect(reponse.status).toBe(403);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "clesApi",
      "ecriture",
    );
    expect(dbUpdateMock).not.toHaveBeenCalled();
  });

  it("renvoie 400 { error } quand le corps est invalide", async () => {
    verifierDroitMock.mockReturnValue(null);

    const reponse = await PATCH(creerRequestPatch({}), params);

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(typeof corps.error).toBe("string");
    expect(dbUpdateMock).not.toHaveBeenCalled();
  });

  it("renvoie 404 quand la cle est introuvable (DB mockee)", async () => {
    verifierDroitMock.mockReturnValue(null);
    // update().set().where().returning() resout un tableau vide.
    vi.mocked(dbReturningMock).mockResolvedValueOnce([]);

    const reponse = await PATCH(creerRequestPatch(corpsValide), params);

    expect(reponse.status).toBe(404);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: "Clé introuvable" });
    expect(dbUpdateMock).toHaveBeenCalled();
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "clesApi",
      "ecriture",
    );
  });

  it("renvoie 204 quand la revocation reussit (DB mockee)", async () => {
    verifierDroitMock.mockReturnValue(null);
    vi.mocked(dbReturningMock).mockResolvedValueOnce([{ id: ID_CLE }]);

    const reponse = await PATCH(creerRequestPatch(corpsValide), params);

    expect(reponse.status).toBe(204);
    expect(dbUpdateMock).toHaveBeenCalled();
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "clesApi",
      "ecriture",
    );
  });
});
