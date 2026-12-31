import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks : aucune connexion Postgres, aucune session reelle ---------------
// La DB est mockee pour qu'aucun appel reel vers Postgres ne soit possible.
// La suppression utilise supprimerParId (=> supprimerAvecAudit) qui appelle
// db.transaction ; elle n'est pas mockee ici car les tests de DELETE
// s'arretent au refus de droit (403) avant d'atteindre la DB.
vi.mock("@/db", () => ({
  db: {
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([]),
        orderBy: vi.fn().mockResolvedValue([]),
      }),
    }),
    update: vi.fn().mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([]),
        }),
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
import { DELETE, GET, PATCH } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);
const obtenirSessionMock = vi.mocked(obtenirSession);

function construireRequete(
  methode: "GET" | "PATCH" | "DELETE",
  corps?: unknown,
): NextRequest {
  return new NextRequest("http://localhost/api/questionnaires/q1", {
    method: methode,
    ...(corps !== undefined ? { body: JSON.stringify(corps) } : {}),
  });
}

const params = { params: Promise.resolve({ id: "550e8400-e29b-41d4-a716-446655440000" }) };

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

describe("GET /api/questionnaires/[id]", () => {
  it("retourne 401 quand il n'y a pas de session", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await GET(construireRequete("GET"), params);

    expect(reponse.status).toBe(401);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "questionnaires",
      "lecture",
    );
  });

  it("retourne 403 quand la session est presente mais sans droit", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await GET(construireRequete("GET"), params);

    expect(reponse.status).toBe(403);
    expect(db.update).not.toHaveBeenCalled();
  });

  it("retourne 404 quand le questionnaire est introuvable (DB mockee)", async () => {
    verifierDroitMock.mockReturnValue(null);
    // select().from().where() resout un tableau vide (ligne absente).
    const reponse = await GET(construireRequete("GET"), params);

    expect(reponse.status).toBe(404);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: "Introuvable" });
  });
});

describe("PATCH /api/questionnaires/[id]", () => {
  it("retourne 403 sans droit d'ecriture", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await PATCH(
      construireRequete("PATCH", { titre: "Modifie" }),
      params,
    );

    expect(reponse.status).toBe(403);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "questionnaires",
      "ecriture",
    );
    // Validation ni DB n'atteintes (refus avant).
    expect(db.update).not.toHaveBeenCalled();
  });

  it("retourne 400 { error } sur un corps invalide", async () => {
    verifierDroitMock.mockReturnValue(null);

    const reponse = await PATCH(construireRequete("PATCH", {}), params);

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: expect.any(String) });
    expect(db.update).not.toHaveBeenCalled();
  });

  it("retourne 404 quand le questionnaire est introuvable (DB mockee)", async () => {
    verifierDroitMock.mockReturnValue(null);
    // update().set().where().returning() resout un tableau vide.
    const reponse = await PATCH(
      construireRequete("PATCH", { titre: "Modifie" }),
      params,
    );

    expect(reponse.status).toBe(404);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: "Introuvable" });
  });
});

describe("DELETE /api/questionnaires/[id]", () => {
  it("retourne 403 sans droit de suppression", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await DELETE(construireRequete("DELETE"), params);

    expect(reponse.status).toBe(403);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "questionnaires",
      "suppression",
    );
  });
});
