import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucune authentification réelle) ------

// src/db : le proxy paresseux est simulé, la liste revient vide.
vi.mock("@/db", () => {
  const chaine = { from: vi.fn().mockReturnValue([]) };
  return { db: { select: vi.fn().mockReturnValue(chaine) } };
});

// src/lib/autorisation : on simule obtenirJetonApiPublique (retourne un jeton
// valide avec cleId) et estAutoriseParScope (toujours true) pour tester
// uniquement le contrôle de débit (couche 1 IP + couche 2 cleId).
vi.mock("@/lib/autorisation", () => ({
  obtenirJetonApiPublique: vi.fn().mockResolvedValue({
    cleId: "cle-test-123",
    clientId: "client-test",
    scopes: ["contacts:lecture"],
    expiresAt: Date.now() + 3_600_000,
  }),
  estAutoriseParScope: vi.fn().mockReturnValue(true),
}));

import { reinitialiserDebit } from "@/lib/limiteur-api-publique";
import { GET } from "./route";

function creerRequest(ip: string): NextRequest {
  return new NextRequest("http://localhost/api/public/contacts", {
    method: "GET",
    headers: { "x-forwarded-for": ip },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  reinitialiserDebit();
});

describe("GET /api/public/contacts (contrôle de débit)", () => {
  it("laisse passer sous le seuil (nominal, 200)", async () => {
    const reponse = await GET(creerRequest("198.51.100.1"));
    expect(reponse.status).toBe(200);
    await expect(reponse.json()).resolves.toEqual([]);
  });

  it("renvoie 429 { error } après dépassement du plafond", async () => {
    const ip = "198.51.100.2";
    // DEFAUT_LECTURE = 120 requêtes / 60 s par IP : la 121e est refusée.
    for (let i = 0; i < 120; i += 1) {
      const reponse = await GET(creerRequest(ip));
      expect(reponse.status).toBe(200);
    }
    const refus = await GET(creerRequest(ip));
    expect(refus.status).toBe(429);
    const corps = await refus.json();
    expect(corps).toEqual({ error: "Trop de requêtes, réessayez plus tard" });
    // La clé/IP ne fuite jamais dans la réponse.
    expect(JSON.stringify(corps)).not.toContain(ip);
  });

  it("ne bloque pas une autre IP (compteurs indépendants)", async () => {
    const ip = "198.51.100.3";
    for (let i = 0; i < 121; i += 1) {
      await GET(creerRequest(ip));
    }
    const autre = await GET(creerRequest("198.51.100.4"));
    expect(autre.status).toBe(200);
  });
});
