import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "./route";
import { NextRequest } from "next/server";

const CLE_TEST = "a".repeat(32);
const TICKET_ID = "550e8400-e29b-41d4-a716-446655440001";
const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";

function requestPOST(body: unknown, headers?: Record<string, string>): NextRequest {
  const h = new Headers({ "Content-Type": "application/json" });
  if (headers) Object.entries(headers).forEach(([k, v]) => h.set(k, v));
  return new NextRequest(`http://localhost/api/sav/tickets/${TICKET_ID}/messages`, {
    method: "POST",
    headers: h,
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/sav/tickets/[id]/messages", () => {
  const corpsClientValide = {
    clientId: CLIENT_ID,
    contenu: "Message du client",
    auteurNom: "Jean Dupont",
  };

  it("retourne 503 si SAV_S2S_CLE_INTERNE absente (appel client)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", "");
    const req = requestPOST(corpsClientValide, { "x-cle-interne": CLE_TEST });
    const res = await POST(req, { params: Promise.resolve({ id: TICKET_ID }) });
    expect(res.status).toBe(503);
  });

  it("retourne 401 si en-tête x-cle-interne invalide (appel client)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const req = requestPOST(corpsClientValide, { "x-cle-interne": "mauvaise-cle" });
    const res = await POST(req, { params: Promise.resolve({ id: TICKET_ID }) });
    expect(res.status).toBe(401);
  });

  it("retourne 400 si id invalide (pas UUID)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const req = requestPOST(corpsClientValide, { "x-cle-interne": CLE_TEST });
    const res = await POST(req, { params: Promise.resolve({ id: "pas-un-uuid" }) });
    expect(res.status).toBe(400);
  });

  it("retourne 400 si clientId invalide (pas UUID)", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const req = requestPOST(
      { ...corpsClientValide, clientId: "pas-un-uuid" },
      { "x-cle-interne": CLE_TEST },
    );
    const res = await POST(req, { params: Promise.resolve({ id: TICKET_ID }) });
    expect(res.status).toBe(400);
  });

  it("retourne 400 si contenu manquant", async () => {
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const req = requestPOST({ clientId: CLIENT_ID }, { "x-cle-interne": CLE_TEST });
    const res = await POST(req, { params: Promise.resolve({ id: TICKET_ID }) });
    expect(res.status).toBe(400);
  });
});