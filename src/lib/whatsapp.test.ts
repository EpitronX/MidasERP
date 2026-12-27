import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  whatsappConfigure,
  colonneDeclencheur,
  envoyerMessageGroupeWhatsapp,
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
  beforeEach(() => {
    delete process.env.WHATSAPP_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  });

  it("n'appelle jamais Meta tant que WhatsApp n'est pas configuré (D-WA5 en attente)", async () => {
    const fetchEspion = vi.spyOn(globalThis, "fetch");

    await envoyerMessageGroupeWhatsapp("groupe-test", "Message de test");

    expect(fetchEspion).not.toHaveBeenCalled();
    fetchEspion.mockRestore();
  });
});
