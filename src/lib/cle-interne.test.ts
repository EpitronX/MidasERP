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

const CLE_TEST = "a".repeat(32); // 32 chars, pas placeholder, longueur OK

describe("refuserSiCleInterneInvalide", () => {
  it("retourne null quand l'en-tête est valide (variable CLES_API_CLE_INTERNE)", () => {
    vi.stubEnv("CLES_API_CLE_INTERNE", CLE_TEST);
    const request = requestAvecEnTete(CLE_TEST);
    const result = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE");
    expect(result).toBeNull();
  });

  it("retourne null quand l'en-tête est valide (variable SAV_S2S_CLE_INTERNE)", () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const request = requestAvecEnTete(CLE_TEST);
    const result = refuserSiCleInterneInvalide(request, "SAV_S2S_CLE_INTERNE");
    expect(result).toBeNull();
  });

  it("retourne 401 quand l'en-tête est invalide", () => {
    vi.stubEnv("CLES_API_CLE_INTERNE", CLE_TEST);
    const request = requestAvecEnTete("mauvaise-cle");
    const result = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE") as
      | { status: number }
      | null;
    expect(result?.status).toBe(401);
  });

  it("retourne 401 quand l'en-tête est absent", () => {
    vi.stubEnv("CLES_API_CLE_INTERNE", CLE_TEST);
    const request = requestAvecEnTete(undefined);
    const result = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE") as
      | { status: number }
      | null;
    expect(result?.status).toBe(401);
  });

  it("retourne 503 générique quand la variable d'environnement est absente", async () => {
    vi.unstubAllEnvs();
    const request = requestAvecEnTete(CLE_TEST);
    const result = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE") as
      | { status: number; json: () => Promise<{ error: string }> } | null;
    expect(result?.status).toBe(503);
    if (result) {
      const body = await result.json();
      expect(body.error).toBe("Erreur de configuration serveur");
    }
  });

  it("retourne 503 quand la variable contient le placeholder public", async () => {
    vi.stubEnv("CLES_API_CLE_INTERNE", "changez-moi-avec-une-valeur-aleatoire-longue");
    const request = requestAvecEnTete("changez-moi-avec-une-valeur-aleatoire-longue");
    const result = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE") as
      | { status: number; json: () => Promise<{ error: string }> } | null;
    expect(result?.status).toBe(503);
    if (result) {
      const body = await result.json();
      expect(body.error).toBe("Erreur de configuration serveur");
    }
  });

  it("retourne 503 quand la variable est trop courte (< 32 caractères)", async () => {
    vi.stubEnv("CLES_API_CLE_INTERNE", "trop-court");
    const request = requestAvecEnTete("trop-court");
    const result = refuserSiCleInterneInvalide(request, "CLES_API_CLE_INTERNE") as
      | { status: number; json: () => Promise<{ error: string }> } | null;
    expect(result?.status).toBe(503);
    if (result) {
      const body = await result.json();
      expect(body.error).toBe("Erreur de configuration serveur");
    }
  });
});
