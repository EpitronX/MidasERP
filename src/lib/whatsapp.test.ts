import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const selectMock = vi.hoisted(() => vi.fn());

vi.mock("@/db", () => ({
  db: {
    select: selectMock,
  },
}));

vi.mock("@/db/schema-metier", () => ({
  whatsappGroupes: {
    actif: "actif",
    groupeId: "groupe_id",
    notifiePaiementSansFacture: "notifie_paiement_sans_facture",
    notifieTicketSupportOuvert: "notifie_ticket_support_ouvert",
    notifieRelanceProspectionBloquee: "notifie_relance_prospection_bloquee",
  },
}));

import {
  whatsappConfigure,
  colonneDeclencheur,
  envoyerMessageGroupeWhatsapp,
  notifierGroupesWhatsapp,
} from "./whatsapp";

describe("whatsappConfigure", () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it("refuse quand le token ou l'identifiant de numéro manque", () => {
    delete process.env.WHATSAPP_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    expect(whatsappConfigure()).toBe(false);
  });

  it("autorise seulement quand les deux variables sont présentes", () => {
    process.env.WHATSAPP_TOKEN = "jeton-test";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
    expect(whatsappConfigure()).toBe(true);
  });
});

describe("colonneDeclencheur", () => {
  it("associe chaque déclencheur à sa colonne de souscription", () => {
    expect(colonneDeclencheur("paiement_sans_facture")).toBe(
      "notifiePaiementSansFacture",
    );
    expect(colonneDeclencheur("ticket_support_ouvert")).toBe(
      "notifieTicketSupportOuvert",
    );
    expect(colonneDeclencheur("relance_prospection_bloquee")).toBe(
      "notifieRelanceProspectionBloquee",
    );
  });
});

describe("envoyerMessageGroupeWhatsapp", () => {
  const original = { ...process.env };

  beforeEach(() => {
    delete process.env.WHATSAPP_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...original };
    vi.restoreAllMocks();
  });

  it("n'appelle jamais Meta tant que WhatsApp n'est pas configuré (D-WA5 en attente)", async () => {
    const fetchEspion = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      text: async () => "",
    } as Response);

    await envoyerMessageGroupeWhatsapp("groupe-test", "Message de test");

    expect(fetchEspion).not.toHaveBeenCalled();
  });

  it("n'appelle jamais Meta quand le groupeId est absent", async () => {
    process.env.WHATSAPP_TOKEN = "jeton-test";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
    const fetchEspion = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      text: async () => "",
    } as Response);

    await envoyerMessageGroupeWhatsapp("", "Message de test");

    expect(fetchEspion).not.toHaveBeenCalled();
  });
});

describe("notifierGroupesWhatsapp", () => {
  const original = { ...process.env };

  beforeEach(() => {
    delete process.env.WHATSAPP_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...original };
    vi.restoreAllMocks();
  });

  it("ne lit pas la base tant que WhatsApp n'est pas configuré (fail-open)", async () => {
    await notifierGroupesWhatsapp("paiement_sans_facture", "Test");

    expect(selectMock).not.toHaveBeenCalled();
  });

  it("n'échoue pas si la lecture des groupes échoue (contrat non bloquant)", async () => {
    process.env.WHATSAPP_TOKEN = "jeton-test";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
    const consoleErreur = vi.spyOn(console, "error").mockImplementation(() => {});
    selectMock.mockImplementation(() => {
      throw new Error("DB indisponible");
    });

    await expect(
      notifierGroupesWhatsapp("ticket_support_ouvert", "Test"),
    ).resolves.toBeUndefined();

    expect(consoleErreur).toHaveBeenCalled();
  });

  it("envoie aux groupes actifs abonnés et ignore les groupes sans groupeId", async () => {
    process.env.WHATSAPP_TOKEN = "jeton-test";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
    const fetchEspion = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      text: async () => "",
    } as Response);
    selectMock.mockReturnValue({
      from: () => ({
        where: async () => [
          { nom: "Equipe A", groupeId: "grp-1" },
          { nom: "Equipe sans id", groupeId: null },
          { nom: "Equipe B", groupeId: "grp-2" },
        ],
      }),
    });

    await notifierGroupesWhatsapp("paiement_sans_facture", "Alerte paiement");

    expect(fetchEspion).toHaveBeenCalledTimes(2);
    expect(fetchEspion).toHaveBeenCalledWith(
      "https://graph.facebook.com/v27.0/123456/messages",
      expect.objectContaining({
        method: "POST",
        headers: {
          Authorization: "Bearer jeton-test",
          "Content-Type": "application/json",
        },
      }),
    );
    const corps = JSON.parse(
      (fetchEspion.mock.calls[0][1] as RequestInit).body as string,
    );
    expect(corps).toMatchObject({
      messaging_product: "whatsapp",
      recipient_type: "group",
      to: "grp-1",
      type: "text",
      text: { body: "Alerte paiement" },
    });
  });

  it("n'interrompt pas les notifications suivantes si un envoi échoue", async () => {
    process.env.WHATSAPP_TOKEN = "jeton-test";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
    const consoleErreur = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchEspion = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: async () => "erreur Meta",
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        text: async () => "",
      } as Response);
    selectMock.mockReturnValue({
      from: () => ({
        where: async () => [
          { nom: "Equipe A", groupeId: "grp-1" },
          { nom: "Equipe B", groupeId: "grp-2" },
        ],
      }),
    });

    await expect(
      notifierGroupesWhatsapp("ticket_support_ouvert", "Nouveau ticket"),
    ).resolves.toBeUndefined();

    expect(fetchEspion).toHaveBeenCalledTimes(2);
    expect(consoleErreur).toHaveBeenCalled();
  });
});
