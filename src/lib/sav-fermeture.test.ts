import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  estTicketAFermer,
  MESSAGE_AUTO_FERMETURE,
  AUTEUR_AUTO_FERMETURE,
  AUTEUR_NOM_AUTO_FERMETURE,
} from "./sav-fermeture";

describe("sav-fermeture - estTicketAFermer", () => {
  const maintenant = new Date("2026-12-31T12:00:00.000Z");
  const ticketBase = {
    id: "aaa11111-2222-3333-4444-555555555555",
    createdAt: new Date("2026-12-20T10:00:00.000Z"),
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(maintenant);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("retourne false pour un ticket 'ouvert' (statut non éligible)", () => {
    const ticket = { ...ticketBase, statut: "ouvert" as const };
    const resultat = estTicketAFermer(ticket, null, maintenant);
    expect(resultat.doitFermer).toBe(false);
    expect(resultat.raison).toContain('"ouvert" non éligible');
  });

  it("retourne false pour un ticket 'en_cours' (statut non éligible)", () => {
    const ticket = { ...ticketBase, statut: "en_cours" as const };
    const resultat = estTicketAFermer(ticket, null, maintenant);
    expect(resultat.doitFermer).toBe(false);
    expect(resultat.raison).toContain('"en_cours" non éligible');
  });

  it("retourne false pour un ticket 'ferme' (statut non éligible)", () => {
    const ticket = { ...ticketBase, statut: "ferme" as const };
    const resultat = estTicketAFermer(ticket, null, maintenant);
    expect(resultat.doitFermer).toBe(false);
    expect(resultat.raison).toContain('"ferme" non éligible');
  });

  it("retourne true pour un ticket 'resolu' sans message, créé il y a 11 jours", () => {
    // Ticket créé le 20 déc, aujourd'hui 31 déc = 11 jours
    const ticket = { ...ticketBase, statut: "resolu" as const };
    const resultat = estTicketAFermer(ticket, null, maintenant);
    expect(resultat.doitFermer).toBe(true);
    expect(resultat.raison).toContain("Inactif depuis");
  });

  it("retourne false pour un ticket 'resolu' sans message, créé il y a 5 jours", () => {
    const ticketRecent = {
      ...ticketBase,
      statut: "resolu" as const,
      createdAt: new Date("2026-12-26T10:00:00.000Z"), // 5 jours
    };
    const resultat = estTicketAFermer(ticketRecent, null, maintenant);
    expect(resultat.doitFermer).toBe(false);
    expect(resultat.raison).toContain("Actif");
  });

  it("retourne true pour un ticket 'resolu' avec dernier message il y a 8 jours", () => {
    const ticket = { ...ticketBase, statut: "resolu" as const };
    const dernierMessage = new Date("2026-12-23T10:00:00.000Z"); // 8 jours avant 31 déc
    const resultat = estTicketAFermer(ticket, dernierMessage, maintenant);
    expect(resultat.doitFermer).toBe(true);
    expect(resultat.raison).toContain("Inactif depuis");
  });

  it("retourne false pour un ticket 'resolu' avec dernier message il y a 5 jours", () => {
    const ticket = { ...ticketBase, statut: "resolu" as const };
    const dernierMessage = new Date("2026-12-26T10:00:00.000Z"); // 5 jours
    const resultat = estTicketAFermer(ticket, dernierMessage, maintenant);
    expect(resultat.doitFermer).toBe(false);
    expect(resultat.raison).toContain("Actif");
  });

  it("prend en compte le dernier message plutôt que createdAt si plus récent", () => {
    // Ticket créé il y a 11 jours, mais dernier message il y a 3 jours
    const ticket = { ...ticketBase, statut: "resolu" as const };
    const dernierMessage = new Date("2026-12-28T10:00:00.000Z"); // 3 jours
    const resultat = estTicketAFermer(ticket, dernierMessage, maintenant);
    expect(resultat.doitFermer).toBe(false);
    expect(resultat.raison).toContain("Actif");
  });

  it("utilise createdAt si dernier message est plus ancien (cas improbable mais possible)", () => {
    // Ticket créé il y a 5 jours, mais dernier message il y a 10 jours (incohérent)
    const ticketRecent = {
      ...ticketBase,
      statut: "resolu" as const,
      createdAt: new Date("2026-12-26T10:00:00.000Z"),
    };
    const dernierMessageAncien = new Date("2026-12-21T10:00:00.000Z");
    const resultat = estTicketAFermer(ticketRecent, dernierMessageAncien, maintenant);
    // Doit prendre le plus récent (createdAt = 5 jours) -> pas de fermeture
    expect(resultat.doitFermer).toBe(false);
  });

  it("respecte le délai personnalisé (ex. 14 jours)", () => {
    const ticket = { ...ticketBase, statut: "resolu" as const };
    const dernierMessage = new Date("2026-12-20T10:00:00.000Z"); // 11 jours
    const resultat = estTicketAFermer(ticket, dernierMessage, maintenant, 14);
    expect(resultat.doitFermer).toBe(false); // 11 < 14
    const resultat7 = estTicketAFermer(ticket, dernierMessage, maintenant, 7);
    expect(resultat7.doitFermer).toBe(true); // 11 > 7
  });

  it("gère le cas limite : exactement 7 jours (pas de fermeture, > 7 requis)", () => {
    const ticket = { ...ticketBase, statut: "resolu" as const };
    const dernierMessage = new Date("2026-12-24T12:00:00.000Z"); // exactement 7 jours avant 31 déc 12:00
    const resultat = estTicketAFermer(ticket, dernierMessage, maintenant);
    // 7 jours exactement = pas encore > 7 jours -> pas de fermeture
    expect(resultat.doitFermer).toBe(false);
  });

  it("ferme si strictement plus de 7 jours (7 jours + 1 minute)", () => {
    const ticket = { ...ticketBase, statut: "resolu" as const };
    const dernierMessage = new Date("2026-12-24T11:59:00.000Z"); // 7j + 1min
    const resultat = estTicketAFermer(ticket, dernierMessage, maintenant);
    expect(resultat.doitFermer).toBe(true);
  });
});

describe("sav-fermeture - constantes", () => {
  it("MESSAGE_AUTO_FERMETURE est défini et non vide", () => {
    expect(MESSAGE_AUTO_FERMETURE).toBeDefined();
    expect(MESSAGE_AUTO_FERMETURE.length).toBeGreaterThan(0);
  });

  it("AUTEUR_AUTO_FERMETURE vaut 'editeur'", () => {
    expect(AUTEUR_AUTO_FERMETURE).toBe("editeur");
  });

  it("AUTEUR_NOM_AUTO_FERMETURE est défini", () => {
    expect(AUTEUR_NOM_AUTO_FERMETURE).toBeDefined();
    expect(AUTEUR_NOM_AUTO_FERMETURE.length).toBeGreaterThan(0);
  });
});