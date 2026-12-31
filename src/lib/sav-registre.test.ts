import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  listerMesTickets,
  consulterMonTicket,
  obtenirMonQuotaSav,
  creerMonTicket,
  envoyerMonMessage,
} from "./sav-registre";

const REGISTRE_URL = "https://registre.midaserp.com";
const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";
const CLE_TEST = "a".repeat(32);

const MOCK_TICKETS = [
  {
    id: "550e8400-e29b-41d4-a716-446655440001",
    sujet: "Ticket 1",
    description: null,
    statut: "ouvert",
    priorite: "normale",
    createdAt: "2026-12-31T10:00:00.000Z",
  },
];

const MOCK_TICKET_WITH_MESSAGES = {
  ...MOCK_TICKETS[0],
  messages: [
    {
      id: "550e8400-e29b-41d4-a716-446655440002",
      auteur: "client" as const,
      auteurNom: "Jean Dupont",
      contenu: "Premier message",
      createdAt: "2026-12-31T10:00:00.000Z",
    },
  ],
};

const MOCK_QUOTA = { ticketsCeMois: 5, plafond: 10, horsForfait: false };
const MOCK_CREATED_TICKET = { ...MOCK_TICKETS[0], quota: MOCK_QUOTA };
const MOCK_MESSAGE = {
  id: "550e8400-e29b-41d4-a716-446655440003",
  auteur: "client" as const,
  auteurNom: "Jean Dupont",
  contenu: "Nouveau message",
  createdAt: "2026-12-31T11:00:00.000Z",
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("REGISTRE_URL", REGISTRE_URL);
  vi.stubEnv("CLIENT_ID", CLIENT_ID);
  vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);

  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function mockFetchOk<T>(data: T) {
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => data,
  });
}

function mockFetchStatus(status: number) {
  fetchMock.mockResolvedValue({
    ok: false,
    status,
    json: async () => ({ error: "Erreur" }),
  });
}

function mockFetchThrow() {
  fetchMock.mockRejectedValue(new Error("Network error"));
}

function getLastFetchHeaders(): Headers | undefined {
  const calls = fetchMock.mock.calls;
  if (calls.length === 0) return undefined;
  const lastCall = calls[calls.length - 1];
  return lastCall[1]?.headers instanceof Headers
    ? lastCall[1].headers
    : new Headers(lastCall[1]?.headers as Record<string, string>);
}

describe("sav-registre - injection en-tête x-cle-interne", () => {
  it("injecte x-cle-interne dans listerMesTickets", async () => {
    mockFetchOk(MOCK_TICKETS);
    await listerMesTickets();
    const headers = getLastFetchHeaders();
    expect(headers?.get("x-cle-interne")).toBe(CLE_TEST);
  });

  it("injecte x-cle-interne dans consulterMonTicket", async () => {
    mockFetchOk(MOCK_TICKET_WITH_MESSAGES);
    await consulterMonTicket("550e8400-e29b-41d4-a716-446655440001");
    const headers = getLastFetchHeaders();
    expect(headers?.get("x-cle-interne")).toBe(CLE_TEST);
  });

  it("injecte x-cle-interne dans obtenirMonQuotaSav", async () => {
    mockFetchOk(MOCK_QUOTA);
    await obtenirMonQuotaSav();
    const headers = getLastFetchHeaders();
    expect(headers?.get("x-cle-interne")).toBe(CLE_TEST);
  });

  it("injecte x-cle-interne dans creerMonTicket", async () => {
    mockFetchOk(MOCK_CREATED_TICKET);
    await creerMonTicket({ sujet: "Test", description: "Desc", priorite: "haute" });
    const headers = getLastFetchHeaders();
    expect(headers?.get("x-cle-interne")).toBe(CLE_TEST);
  });

  it("injecte x-cle-interne dans envoyerMonMessage", async () => {
    mockFetchOk(MOCK_MESSAGE);
    await envoyerMonMessage("550e8400-e29b-41d4-a716-446655440001", {
      contenu: "Message",
      auteurNom: "Jean",
    });
    const headers = getLastFetchHeaders();
    expect(headers?.get("x-cle-interne")).toBe(CLE_TEST);
  });
});

describe("sav-registre - repli silencieux D13", () => {
  it("retourne undefined si REGISTRE_URL absent", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("CLIENT_ID", CLIENT_ID);
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const result = await listerMesTickets();
    expect(result).toBeUndefined();
  });

  it("retourne undefined si CLIENT_ID absent", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", REGISTRE_URL);
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const result = await listerMesTickets();
    expect(result).toBeUndefined();
  });

  it("retourne undefined si registre injoignable (erreur réseau)", async () => {
    mockFetchThrow();
    const result = await listerMesTickets();
    expect(result).toBeUndefined();
  });

  it("retourne undefined si registre répond 401 (clé invalide)", async () => {
    mockFetchStatus(401);
    const result = await listerMesTickets();
    expect(result).toBeUndefined();
  });

  it("retourne undefined si registre répond 503 (non configuré)", async () => {
    mockFetchStatus(503);
    const result = await listerMesTickets();
    expect(result).toBeUndefined();
  });

  it("consulterMonTicket retourne 'introuvable' sur 404", async () => {
    mockFetchStatus(404);
    const result = await consulterMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result.statut).toBe("introuvable");
  });

  it("consulterMonTicket retourne 'introuvable' sur 403", async () => {
    mockFetchStatus(403);
    const result = await consulterMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result.statut).toBe("introuvable");
  });

  it("consulterMonTicket retourne 'indisponible' sur 500", async () => {
    mockFetchStatus(500);
    const result = await consulterMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result.statut).toBe("indisponible");
  });

  it("ne casse pas si SAV_S2S_CLE_INTERNE absente côté conteneur (repli D13)", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", REGISTRE_URL);
    vi.stubEnv("CLIENT_ID", CLIENT_ID);
    // SAV_S2S_CLE_INTERNE non définie
    mockFetchOk(MOCK_TICKETS);
    const result = await listerMesTickets();
    expect(result).toEqual(MOCK_TICKETS);
    // Vérifier qu'aucun en-tête x-cle-interne n'a été envoyé
    const headers = getLastFetchHeaders();
    expect(headers?.get("x-cle-interne")).toBeNull();
  });
});