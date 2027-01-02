import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks : aucune connexion Postgres, aucune session reelle ---------------
// La DB est mockee pour qu'aucun appel reel vers Postgres ne soit possible.
vi.mock("@/db", () => ({
  db: {
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
        orderBy: vi.fn().mockResolvedValue([]),
      }),
    }),
    insert: vi.fn().mockReturnValue({
      values: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([{ id: "q1", titre: "Titre" }]),
      }),
    }),
  },
}));

// verifierDroit et obtenirSession sont controles pour simuler presence/absence
// de session et droits, sans faire appel au jeton de session (ni a SESSION_SECRET).
vi.mock("@/lib/autorisation", () => ({
  verifierDroit: vi.fn(),
  obtenirSession: vi.fn(),
}));

import { db } from "@/db";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { GET, POST } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);
const obtenirSessionMock = vi.mocked(obtenirSession);

function construireRequete(
  methode: "GET" | "POST",
  corps?: unknown,
): NextRequest {
  return new NextRequest("http://localhost/api/questionnaires", {
    method: methode,
    ...(corps !== undefined ? { body: JSON.stringify(corps) } : {}),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  // Garde-fou : aucun appel accidentel vers Postgres ni vers le secret de session.
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
  // Defaut : administrateur authentifie, droit accorde.
  obtenirSessionMock.mockReturnValue({
    userId: "u1",
    role: "administrateur",
    expiresAt: Date.now() + 100000,
  });
  verifierDroitMock.mockReturnValue(null);
});

describe("GET /api/questionnaires", () => {
  it("retourne 401 quand il n'y a pas de session", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await GET(construireRequete("GET"));

    expect(reponse.status).toBe(401);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "questionnaires",
      "lecture",
    );
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: "Non authentifie" });
    // Aucune requete n'est envoyee a la base (court-circuit avant la DB).
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("retourne 403 quand la session est presente mais sans droit", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await GET(construireRequete("GET"));

    expect(reponse.status).toBe(403);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "questionnaires",
      "lecture",
    );
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("retourne la liste quand le droit est accorde (DB mockee, pas de Postgres)", async () => {
    verifierDroitMock.mockReturnValue(null);

    const reponse = await GET(construireRequete("GET"));

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual([]);
    expect(db.insert).not.toHaveBeenCalled();
  });
});

describe("POST /api/questionnaires", () => {
  it("retourne 403 sans droit d'ecriture", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await POST(
      construireRequete("POST", { titre: "Questionnaire" }),
    );

    expect(reponse.status).toBe(403);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "questionnaires",
      "ecriture",
    );
    // Validation ni DB n'atteintes (refus avant).
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("retourne 400 { error } sur un corps invalide", async () => {
    verifierDroitMock.mockReturnValue(null);

    const reponse = await POST(construireRequete("POST", {}));

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: expect.any(String) });
    // Le corps est rejete par la validation avant toute ecriture en base.
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("cree et retourne 201 (DB mockee, pas de Postgres)", async () => {
    verifierDroitMock.mockReturnValue(null);

    const reponse = await POST(
      construireRequete("POST", { titre: "Mon questionnaire" }),
    );

    expect(reponse.status).toBe(201);
    const corps = await reponse.json();
    expect(corps.id).toBe("q1");
    expect(db.insert).toHaveBeenCalled();
  });
});
