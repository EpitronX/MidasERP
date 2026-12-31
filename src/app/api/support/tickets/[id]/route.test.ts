import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks : aucune session reelle, aucun appel vers le registre central ----
// verifierDroit est controle pour simuler presence/absence de droit ;
// consulterMonTicket (src/lib/sav-registre.ts) est remplace par un stub qui
// rend la discrimination trouve | introuvable | indisponible, sans fetch.
vi.mock("@/lib/autorisation", () => ({
  verifierDroit: vi.fn(),
}));

vi.mock("@/lib/sav-registre", () => ({
  consulterMonTicket: vi.fn(),
}));

import { verifierDroit } from "@/lib/autorisation";
import { consulterMonTicket } from "@/lib/sav-registre";
import { GET } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);
const consulterMonTicketMock = vi.mocked(consulterMonTicket);

function construireRequete(): NextRequest {
  return new NextRequest("http://localhost/api/support/tickets/t1");
}

const params = {
  params: Promise.resolve({ id: "550e8400-e29b-41d4-a716-446655440000" }),
};

const ticket = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  sujet: "Problème de billetterie",
  description: null,
  statut: "ouvert",
  priorite: "normale",
  createdAt: "2026-12-31T10:00:00.000Z",
  messages: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  // Defaut : droit accorde, ticket trouve.
  verifierDroitMock.mockReturnValue(null);
  consulterMonTicketMock.mockResolvedValue({ statut: "trouve", ticket });
});

describe("GET /api/support/tickets/[id]", () => {
  it("retourne 403 sans droit de lecture (registre jamais contacte)", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await GET(construireRequete(), params);

    expect(reponse.status).toBe(403);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "tickets",
      "lecture",
    );
    // Refus avant toute requete vers le registre central.
    expect(consulterMonTicketMock).not.toHaveBeenCalled();
  });

  it("retourne 200 avec le ticket quand le registre le trouve", async () => {
    const reponse = await GET(construireRequete(), params);

    expect(reponse.status).toBe(200);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ id: ticket.id, sujet: ticket.sujet });
    expect(consulterMonTicketMock).toHaveBeenCalledWith(
      "550e8400-e29b-41d4-a716-446655440000",
    );
  });

  it("retourne 400 si l'id n'est pas un uuid (registre jamais contacte)", async () => {
    const reponse = await GET(construireRequete(), {
      params: Promise.resolve({ id: "pas-un-uuid" }),
    });

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: "Identifiant invalide" });
    // Refus avant toute requete vers le registre central.
    expect(consulterMonTicketMock).not.toHaveBeenCalled();
  });

  it("retourne 404 seulement si le ticket est reellement introuvable", async () => {
    consulterMonTicketMock.mockResolvedValue({ statut: "introuvable" });

    const reponse = await GET(construireRequete(), params);

    expect(reponse.status).toBe(404);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: "Introuvable" });
  });

  it("retourne 503 si le registre central est indisponible (timeout, non configure, 401, 5xx)", async () => {
    consulterMonTicketMock.mockResolvedValue({ statut: "indisponible" });

    const reponse = await GET(construireRequete(), params);

    expect(reponse.status).toBe(503);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: "service indisponible" });
  });
});
