import { describe, it, expect, vi } from "vitest";
import { refuserSiCleInterneInvalide } from "./cle-interne";
import { NextRequest } from "next/server";

function requestAvecEnTete(enTete?: string): NextRequest {
  const headers = new Headers();
  if (enTete) {
    headers.set("x-cle-interne", enTete);
  }
  return new NextRequest("http://localhost/api/test", { headers });
}

describe("refuserSiCleInterneInvalide", () => {
  it("retourne null quand l'en-tête est valide", () => {
    vi.stubEnv("CLES_API_CLE_INTERNE", "ma-cle-secrète");
    const request = requestAvecEnTete("ma-cle-secrète");
    const result = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE");
    expect(result).toBeNull();
  });

  it("retourne 401 quand l'en-tête est invalide", () => {
    vi.stubEnv("CLES_API_CLE_INTERNE", "ma-cle-secrète");
    const request = requestAvecEnTete("mauvaise-cle");
    const result = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE") as
      | { status: number }
      | null;
    expect(result?.status).toBe(401);
  });

  it("retourne 401 quand l'en-tête est absent", () => {
    vi.stubEnv("CLES_API_CLE_INTERNE", "ma-cle-secrète");
    const request = requestAvecEnTete(undefined);
    const result = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE") as
      | { status: number }
      | null;
    expect(result?.status).toBe(401);
  });

  it("retourne 503 générique quand la variable d'environnement est absente", async () => {
    vi.unstubAllEnvs();
    const request = requestAvecEnTete("ma-cle-secrète");
    const result = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE") as
      | { status: number; json: () => Promise<{ error: string }> } | null;
    expect(result?.status).toBe(503);
    if (result) {
      const body = await result.json();
      expect(body.error).toBe("Erreur de configuration serveur");
    }
  });
});
