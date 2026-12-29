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
  };
  const self = d;
  vi.mocked(d.select).mockReturnValue(self);
  vi.mocked(d.from).mockReturnValue(self);
  vi.mocked(d.where).mockReturnValue(self);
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
import { GET } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);
const dbMock = db as unknown as {
  limit: ReturnType<typeof vi.fn>;
};

const SLUG = "module-paiement-stripe";

function creerRequest(): NextRequest {
  return new NextRequest(`http://localhost/api/store/modules/${SLUG}`, {
    method: "GET",
  });
}

const params = { params: Promise.resolve({ slug: SLUG }) };

const moduleApprouve = {
  id: "11111111-1111-1111-1111-111111111111",
  auteurId: null,
  nom: "Paiement Stripe",
  slug: SLUG,
  description: "Module de paiement par carte bancaire.",
  categorie: "paiement",
  prixMensuelCentimes: 9900,
  statut: "approuve",
  versionGuidelineAcceptee: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  soumisLe: null,
  valideLe: null,
} as unknown as typeof modules.$inferSelect;

beforeEach(() => {
  vi.clearAllMocks();
  // Garde-fou : pas de connexion Postgres accidentelle ni de secret de session.
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
  // Defaut : droit de lecture accorde.
  verifierDroitMock.mockReturnValue(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/store/modules/[slug]", () => {
  it("renvoie 401 quand il n'y a pas de session", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await GET(creerRequest(), params);

    expect(reponse.status).toBe(401);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "modules",
      "lecture",
    );
    // La base n'est pas atteinte.
    expect(dbMock.limit).not.toHaveBeenCalled();
  });

  it("renvoie 403 quand la session est presente mais sans droit", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await GET(creerRequest(), params);

    expect(reponse.status).toBe(403);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "modules",
      "lecture",
    );
    expect(dbMock.limit).not.toHaveBeenCalled();
  });

  it("renvoie 200 et le module quand le droit est accorde et le module est approuve", async () => {
    verifierDroitMock.mockReturnValue(null);
    vi.mocked(dbMock.limit).mockResolvedValueOnce([moduleApprouve]);

    const reponse = await GET(creerRequest(), params);

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual(moduleApprouve);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "modules",
      "lecture",
    );
    expect(dbMock.limit).toHaveBeenCalledTimes(1);
  });

  it("renvoie 404 quand le module est introuvable (DB mockee)", async () => {
    verifierDroitMock.mockReturnValue(null);
    // Aucune ligne correspondante : le tableau est vide.
    vi.mocked(dbMock.limit).mockResolvedValueOnce([]);

    const reponse = await GET(creerRequest(), params);

    expect(reponse.status).toBe(404);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: "Introuvable" });
    expect(dbMock.limit).toHaveBeenCalledTimes(1);
  });
});
