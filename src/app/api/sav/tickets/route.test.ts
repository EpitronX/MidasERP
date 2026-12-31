import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "./route";
import { NextRequest } from "next/server";

const CLE_TEST = "a".repeat(32);
const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";

function requestGET(url: string, headers?: Record<string, string>): NextRequest {
  const h = new Headers();
  if (headers) Object.entries(headers).forEach(([k, v]) => h.set(k, v));
  return new NextRequest(url, { headers: h });
}

function requestPOST(body: unknown, headers?: Record<string, string>): NextRequest {
  const h = new Headers({ "Content-Type": "application/json" });
  if (headers) Object.entries(headers).forEach(([k, v]) => h.set(k, v));
  return new NextRequest("http://localhost/api/sav/tickets", {
    method: "POST",
    headers: h,
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/sav/tickets", () => {
  it("retourne 503 si SAV_S2S_CLE_INTERNE absente (appel conteneur)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", "");
    const req = requestGET(
      `http://localhost/api/sav/tickets?clientId=${CLIENT_ID}`,
      { "x-cle-interne": CLE_TEST },
    );
    const res = await GET(req);
    expect(res.status).toBe(503);
  });

  it("retourne 503 si SAV_S2S_CLE_INTERNE placeholder (appel conteneur)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", "changez-moi-avec-une-valeur-aleatoire-longue");
    const req = requestGET(
      `http://localhost/api/sav/tickets?clientId=${CLIENT_ID}`,
      { "x-cle-interne": "changez-moi-avec-une-valeur-aleatoire-longue" },
    );
    const res = await GET(req);
    expect(res.status).toBe(503);
  });

  it("retourne 503 si SAV_S2S_CLE_INTERNE trop courte (appel conteneur)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", "trop-court");
    const req = requestGET(
      `http://localhost/api/sav/tickets?clientId=${CLIENT_ID}`,
      { "x-cle-interne": "trop-court" },
    );
    const res = await GET(req);
    expect(res.status).toBe(503);
  });

  it("retourne 401 si en-tête x-cle-interne invalide (appel conteneur)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const req = requestGET(
      `http://localhost/api/sav/tickets?clientId=${CLIENT_ID}`,
      { "x-cle-interne": "mauvaise-cle" },
    );
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("retourne 401 si en-tête x-cle-interne absent (appel conteneur)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const req = requestGET(`http://localhost/api/sav/tickets?clientId=${CLIENT_ID}`);
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("retourne 400 si clientId invalide (pas UUID)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const req = requestGET(
      `http://localhost/api/sav/tickets?clientId=pas-un-uuid`,
      { "x-cle-interne": CLE_TEST },
    );
    const res = await GET(req);
    expect(res.status).toBe(400);
  });
});

describe("POST /api/sav/tickets", () => {
  const corpsValide = {
    clientId: CLIENT_ID,
    sujet: "Test ticket",
    description: "Description de test",
    priorite: "normale",
  };

  it("retourne 503 si SAV_S2S_CLE_INTERNE absente", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", "");
    const req = requestPOST(corpsValide, { "x-cle-interne": CLE_TEST });
    const res = await POST(req);
    expect(res.status).toBe(503);
  });

  it("retourne 401 si en-tête x-cle-interne invalide", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const req = requestPOST(corpsValide, { "x-cle-interne": "mauvaise-cle" });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("retourne 400 si corps invalide (clientId manquant)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const req = requestPOST({ sujet: "Test" }, { "x-cle-interne": CLE_TEST });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("retourne 400 si clientId invalide (pas UUID)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const req = requestPOST(
      { ...corpsValide, clientId: "pas-un-uuid" },
      { "x-cle-interne": CLE_TEST },
    );
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});