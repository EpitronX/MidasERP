import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  listerMesTickets,
  consulterMonTicket,
  obtenirMonTicket,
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

  it("retourne undefined si REGISTRE_URL n'est pas en https (D13, non bloquant)", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", "http://registre.midaserp.com");
    vi.stubEnv("CLIENT_ID", CLIENT_ID);
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const result = await listerMesTickets();
    expect(result).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("consulterMonTicket retourne indisponible si REGISTRE_URL n'est pas en https", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", "http://registre.midaserp.com");
    vi.stubEnv("CLIENT_ID", CLIENT_ID);
    const result = await consulterMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result).toEqual({ statut: "indisponible" });
    expect(fetchMock).not.toHaveBeenCalled();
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

  it("retourne undefined si la réponse JSON est invalide (fail-open)", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ inattendu: true }),
    });
    const result = await listerMesTickets();
    expect(result).toBeUndefined();
  });

  it("consulterMonTicket retourne indisponible si la réponse JSON est invalide", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: "x" }),
    });
    const result = await consulterMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result).toEqual({ statut: "indisponible" });
  });

  it("retourne undefined si le JSON lève une exception (fail-open)", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new Error("JSON cassé");
      },
    });
    const result = await obtenirMonQuotaSav();
    expect(result).toBeUndefined();
  });

  it("normalise le slash final de REGISTRE_URL", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", `${REGISTRE_URL}///`);
    vi.stubEnv("CLIENT_ID", CLIENT_ID);
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    mockFetchOk(MOCK_QUOTA);
    await obtenirMonQuotaSav();
    const url = fetchMock.mock.calls[0]?.[0] as string;
    expect(url).toBe(
      `${REGISTRE_URL}/api/sav/quota?clientId=${encodeURIComponent(CLIENT_ID)}`,
    );
  });

  it("consulterMonTicket retourne indisponible sur erreur réseau (D13)", async () => {
    mockFetchThrow();
    const result = await consulterMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result).toEqual({ statut: "indisponible" });
  });

  it("consulterMonTicket retourne indisponible si CLIENT_ID absent", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", REGISTRE_URL);
    vi.stubEnv("SAV_S2S_CLE_INTERNE", CLE_TEST);
    const result = await consulterMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result).toEqual({ statut: "indisponible" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ne transmet pas x-cle-interne si la clé est vide/blanche (repli D13)", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", REGISTRE_URL);
    vi.stubEnv("CLIENT_ID", CLIENT_ID);
    vi.stubEnv("SAV_S2S_CLE_INTERNE", "   ");
    mockFetchOk(MOCK_TICKETS);
    const result = await listerMesTickets();
    expect(result).toEqual(MOCK_TICKETS);
    const headers = getLastFetchHeaders();
    expect(headers?.get("x-cle-interne")).toBeNull();
  });

  it("obtenirMonQuotaSav retourne undefined si configuration absente", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", REGISTRE_URL);
    // CLIENT_ID absent
    const result = await obtenirMonQuotaSav();
    expect(result).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("sav-registre - couverture mutations POST", () => {
  it("creerMonTicket retourne undefined si registre répond 500", async () => {
    mockFetchStatus(500);
    const result = await creerMonTicket({ sujet: "Test" });
    expect(result).toBeUndefined();
  });

  it("creerMonTicket retourne undefined sur erreur réseau", async () => {
    mockFetchThrow();
    const result = await creerMonTicket({ sujet: "Test" });
    expect(result).toBeUndefined();
  });

  it("creerMonTicket envoie le body attendu (clientId + donnees)", async () => {
    mockFetchOk(MOCK_CREATED_TICKET);
    await creerMonTicket({ sujet: "Test", description: "Desc", priorite: "haute" });
    const appel = fetchMock.mock.calls[0];
    expect(appel?.[0]).toBe(`${REGISTRE_URL}/api/sav/tickets`);
    expect(appel?.[1]?.method).toBe("POST");
    expect(JSON.parse(appel?.[1]?.body as string)).toEqual({
      clientId: CLIENT_ID,
      sujet: "Test",
      description: "Desc",
      priorite: "haute",
    });
    const headers = appel?.[1]?.headers as Headers;
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("x-cle-interne")).toBe(CLE_TEST);
  });

  it("creerMonTicket retourne undefined si configuration absente", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("CLIENT_ID", CLIENT_ID);
    const result = await creerMonTicket({ sujet: "Test" });
    expect(result).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("creerMonTicket retourne undefined si la réponse JSON est invalide (fail-open)", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ inattendu: true }),
    });
    const result = await creerMonTicket({ sujet: "Test" });
    expect(result).toBeUndefined();
  });

  it("envoyerMonMessage retourne undefined sur erreur réseau", async () => {
    mockFetchThrow();
    const result = await envoyerMonMessage("ticket-1", { contenu: "Salut" });
    expect(result).toBeUndefined();
  });

  it("envoyerMonMessage retourne undefined si registre répond 401", async () => {
    mockFetchStatus(401);
    const result = await envoyerMonMessage("ticket-1", { contenu: "Salut" });
    expect(result).toBeUndefined();
  });

  it("envoyerMonMessage retourne undefined si configuration absente", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", REGISTRE_URL);
    // CLIENT_ID absent
    const result = await envoyerMonMessage("ticket-1", { contenu: "Salut" });
    expect(result).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("envoyerMonMessage retourne undefined si la réponse JSON est invalide (fail-open)", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ message: "incomplet" }),
    });
    const result = await envoyerMonMessage("ticket-1", { contenu: "Salut" });
    expect(result).toBeUndefined();
  });

  it("envoyerMonMessage encode l'id ticket et envoie le body attendu", async () => {
    mockFetchOk(MOCK_MESSAGE);
    await envoyerMonMessage("id/avec slash", { contenu: "Salut", auteurNom: "Jean" });
    const appel = fetchMock.mock.calls[0];
    expect(appel?.[0]).toBe(
      `${REGISTRE_URL}/api/sav/tickets/${encodeURIComponent("id/avec slash")}/messages`,
    );
    expect(JSON.parse(appel?.[1]?.body as string)).toEqual({
      clientId: CLIENT_ID,
      contenu: "Salut",
      auteurNom: "Jean",
    });
    const headers = appel?.[1]?.headers as Headers;
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("x-cle-interne")).toBe(CLE_TEST);
  });

  it("consulterMonTicket retourne le ticket validé sur 200", async () => {
    mockFetchOk(MOCK_TICKET_WITH_MESSAGES);
    const result = await consulterMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result).toEqual({ statut: "trouve", ticket: MOCK_TICKET_WITH_MESSAGES });
  });

  it("listerMesTickets transmet le signal timeout et les entêtes", async () => {
    mockFetchOk(MOCK_TICKETS);
    await listerMesTickets();
    const options = fetchMock.mock.calls[0]?.[1];
    expect(options?.signal).toBeInstanceOf(AbortSignal);
    const headers = options?.headers as Headers;
    expect(headers.get("x-cle-interne")).toBe(CLE_TEST);
  });

  it("consulterMonTicket transmet le signal timeout et les entêtes", async () => {
    mockFetchOk(MOCK_TICKET_WITH_MESSAGES);
    await consulterMonTicket("550e8400-e29b-41d4-a716-446655440001");
    const options = fetchMock.mock.calls[0]?.[1];
    expect(options?.signal).toBeInstanceOf(AbortSignal);
    const headers = options?.headers as Headers;
    expect(headers.get("x-cle-interne")).toBe(CLE_TEST);
  });

  it("creerMonTicket retourne le ticket créé sur 200", async () => {
    mockFetchOk(MOCK_CREATED_TICKET);
    const result = await creerMonTicket({ sujet: "Test" });
    expect(result).toEqual(MOCK_CREATED_TICKET);
  });

  it("envoyerMonMessage retourne le message créé sur 200", async () => {
    mockFetchOk(MOCK_MESSAGE);
    const result = await envoyerMonMessage("ticket-1", { contenu: "Salut" });
    expect(result).toEqual(MOCK_MESSAGE);
  });
});

describe("sav-registre - obtenirMonTicket (wrapper)", () => {
  it("retourne le ticket quand le registre répond 200", async () => {
    mockFetchOk(MOCK_TICKET_WITH_MESSAGES);
    const result = await obtenirMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result).toEqual(MOCK_TICKET_WITH_MESSAGES);
  });

  it("retourne undefined quand le ticket est introuvable (404)", async () => {
    mockFetchStatus(404);
    const result = await obtenirMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result).toBeUndefined();
  });

  it("retourne undefined quand le registre est indisponible (erreur réseau)", async () => {
    mockFetchThrow();
    const result = await obtenirMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result).toBeUndefined();
  });

  it("retourne undefined quand la configuration est absente", async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("REGISTRE_URL", REGISTRE_URL);
    // CLIENT_ID absent
    const result = await obtenirMonTicket("550e8400-e29b-41d4-a716-446655440001");
    expect(result).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});