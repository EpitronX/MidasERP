import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks : aucune connexion Postgres, aucun appel HTTP reel ---------------
// @/db : le proxy paresseux est remplace pour qu'aucun appel vers Postgres
// ne soit possible (getDb n'est jamais appele).
vi.mock("@/db", () => {
  const d = {
    select: vi.fn(),
    from: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(),
    update: vi.fn(),
    set: vi.fn(),
    returning: vi.fn(),
  };
  // Les methodes intermediaires de la chaine renvoient le mock lui-meme.
  const self = d;
  vi.mocked(d.select).mockReturnValue(self);
  vi.mocked(d.from).mockReturnValue(self);
  vi.mocked(d.where).mockReturnValue(self);
  vi.mocked(d.update).mockReturnValue(self);
  vi.mocked(d.set).mockReturnValue(self);
  return { db: d };
});

// @/lib/autorisation : verifierDroit est simule (pas de jeton de session,
// ni de SESSION_SECRET verifie pour de vrai).
vi.mock("@/lib/autorisation", () => ({
  verifierDroit: vi.fn(),
}));

import { db } from "@/db";
import type { modules } from "@/db/schema";
import { verifierDroit } from "@/lib/autorisation";
import { PATCH } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);
const dbMock = db as unknown as {
  limit: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  returning: ReturnType<typeof vi.fn>;
};

const SLUG = "module-paiement-stripe";
const MODULE_ID = "11111111-1111-1111-1111-111111111111";

function creerRequest(corps?: unknown): NextRequest {
  return new NextRequest(`http://localhost/api/store/modules/${SLUG}/revue`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(corps ?? {}),
  });
}

const params = { params: Promise.resolve({ slug: SLUG }) };

const moduleSoumis = {
  id: MODULE_ID,
  slug: SLUG,
  statut: "soumis",
} as unknown as typeof modules.$inferSelect;

const moduleApprouve = {
  ...moduleSoumis,
  statut: "approuve",
};

beforeEach(() => {
  vi.clearAllMocks();
  // Garde-fou : pas de connexion Postgres accidentelle ni de secret de session.
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
  // Defaut : droit d'ecriture sur "modules" accorde.
  verifierDroitMock.mockReturnValue(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("PATCH /api/store/modules/[slug]/revue", () => {
  it("renvoie 401 quand il n'y a pas de session", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await PATCH(creerRequest({ statut: "approuve" }), params);

    expect(reponse.status).toBe(401);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "modules",
      "ecriture",
    );
    // La base n'est pas atteinte.
    expect(dbMock.limit).not.toHaveBeenCalled();
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it("renvoie 403 quand la session est presente mais sans droit", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await PATCH(creerRequest({ statut: "approuve" }), params);

    expect(reponse.status).toBe(403);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "modules",
      "ecriture",
    );
    expect(dbMock.limit).not.toHaveBeenCalled();
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it("renvoie 200 et le module mis a jour quand le droit est accorde et le module trouve", async () => {
    verifierDroitMock.mockReturnValue(null);
    // Select : le module soumis existe ; update : la mise a jour retourne la ligne.
    vi.mocked(dbMock.limit).mockResolvedValueOnce([moduleSoumis]);
    vi.mocked(dbMock.returning).mockResolvedValueOnce([moduleApprouve]);

    const reponse = await PATCH(creerRequest({ statut: "approuve" }), params);

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual(moduleApprouve);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "modules",
      "ecriture",
    );
    expect(dbMock.limit).toHaveBeenCalledTimes(1);
    expect(dbMock.update).toHaveBeenCalledTimes(1);
  });

  it("renvoie 404 quand le module est introuvable (DB mockee)", async () => {
    verifierDroitMock.mockReturnValue(null);
    // Aucune ligne correspondante : le tableau est vide.
    vi.mocked(dbMock.limit).mockResolvedValueOnce([]);

    const reponse = await PATCH(creerRequest({ statut: "approuve" }), params);

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toMatchObject({ error: "Introuvable" });
    expect(dbMock.limit).toHaveBeenCalledTimes(1);
    // Pas de mise a jour quand le module n'existe pas.
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it("renvoie 404 quand la mise a jour ne retourne aucune ligne", async () => {
    verifierDroitMock.mockReturnValue(null);
    // Le module existe a la lecture, mais l'update ne retourne rien.
    vi.mocked(dbMock.limit).mockResolvedValueOnce([moduleSoumis]);
    vi.mocked(dbMock.returning).mockResolvedValueOnce([]);

    const reponse = await PATCH(creerRequest({ statut: "rejete" }), params);

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toMatchObject({ error: "Introuvable" });
  });

  it("renvoie 400 quand le corps ne valide pas le schema de revue (statut manquant)", async () => {
    verifierDroitMock.mockReturnValue(null);

    const reponse = await PATCH(creerRequest({}), params);

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(typeof corps.error).toBe("string");
    // La validation precede tout acces a la base.
    expect(dbMock.limit).not.toHaveBeenCalled();
    expect(dbMock.update).not.toHaveBeenCalled();
  });
});
