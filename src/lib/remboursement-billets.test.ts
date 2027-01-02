import { describe, expect, it } from "vitest";
import { montantBilletEnCentimes, peutRembourserBillet } from "./remboursement-billets";

describe("peutRembourserBillet", () => {
  it("autorise un billet confirme avec reference Stripe session", () => {
    expect(
      peutRembourserBillet({
        statutBillet: "confirme",
        dejaRembourse: false,
        stripeSessionIdPresent: true,
      }),
    ).toEqual({ ok: true });
  });

  it("autorise un billet confirme avec reference payment_intent", () => {
    expect(
      peutRembourserBillet({
        statutBillet: "confirme",
        dejaRembourse: false,
        stripePaymentIntentIdPresent: true,
      }),
    ).toEqual({ ok: true });
  });

  it("refuse un billet deja rembourse (flag)", () => {
    expect(
      peutRembourserBillet({
        statutBillet: "confirme",
        dejaRembourse: true,
        stripeSessionIdPresent: true,
      }),
    ).toEqual({ ok: false, erreur: "Ce billet a déjà été remboursé", statut: 409 });
  });

  it("refuse un billet au statut rembourse (idempotence statut)", () => {
    expect(
      peutRembourserBillet({
        statutBillet: "rembourse",
        dejaRembourse: false,
        stripeSessionIdPresent: true,
      }),
    ).toEqual({ ok: false, erreur: "Ce billet a déjà été remboursé", statut: 409 });
  });

  it("refuse un billet non confirme (annule)", () => {
    expect(
      peutRembourserBillet({
        statutBillet: "annule",
        dejaRembourse: false,
        stripeSessionIdPresent: true,
      }),
    ).toEqual({
      ok: false,
      erreur: "Le billet n'est pas confirm\u00e9, impossible de le rembourser",
      statut: 400,
    });
  });

  it("refuse un billet en liste d'attente", () => {
    expect(
      peutRembourserBillet({
        statutBillet: "liste_attente",
        dejaRembourse: false,
        stripeSessionIdPresent: true,
      }),
    ).toEqual({
      ok: false,
      erreur: "Le billet n'est pas confirm\u00e9, impossible de le rembourser",
      statut: 400,
    });
  });

  it("refuse sans reference Stripe", () => {
    const resultat = peutRembourserBillet({
      statutBillet: "confirme",
      dejaRembourse: false,
      stripeSessionIdPresent: false,
      stripePaymentIntentIdPresent: false,
    });
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) {
      expect(resultat.statut).toBe(409);
      expect(resultat.erreur).toMatch(/r\u00e9f\u00e9rence de paiement Stripe/i);
    }
  });
});

describe("montantBilletEnCentimes", () => {
  it("convertit un prix euros string en centimes", () => {
    expect(montantBilletEnCentimes("25.00")).toBe(2500);
    expect(montantBilletEnCentimes("25")).toBe(2500);
    expect(montantBilletEnCentimes("12.50")).toBe(1250);
  });

  it("convertit un nombre", () => {
    expect(montantBilletEnCentimes(10)).toBe(1000);
  });

  it("arrondit au centime le plus proche", () => {
    expect(montantBilletEnCentimes("19.999")).toBe(2000);
  });

  it("retourne null pour valeurs invalides", () => {
    expect(montantBilletEnCentimes(null)).toBeNull();
    expect(montantBilletEnCentimes(undefined)).toBeNull();
    expect(montantBilletEnCentimes("")).toBeNull();
    expect(montantBilletEnCentimes(0)).toBeNull();
    expect(montantBilletEnCentimes(-5)).toBeNull();
    expect(montantBilletEnCentimes("abc")).toBeNull();
  });
});
