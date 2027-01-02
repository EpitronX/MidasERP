import { describe, it, expect, vi, beforeEach } from "vitest";

// --- Mocks DB/push pour tester reserverBilletAvecGestionCapacite ------------
const mocks = vi.hoisted(() => ({
  notifier: vi.fn(async () => {}),
}));

const fakeTx = vi.hoisted(() => {
  const tx = {
    execute: vi.fn(async () => [{ capacite: null }]),
    select: vi.fn(() => {
      const chaine: Record<string, unknown> & Promise<unknown[]> = Object.assign(Promise.resolve([{ valeur: 0 }] as unknown[]), {} as Record<string, unknown>);
      (chaine as Record<string, unknown>).from = vi.fn(() => chaine);
      (chaine as Record<string, unknown>).where = vi.fn(() => chaine);
      return chaine;
    }),
    insert: vi.fn(() => {
      const chaine: Record<string, unknown> & Promise<unknown[]> = Object.assign(Promise.resolve([] as unknown[]), {} as Record<string, unknown>);
      (chaine as Record<string, unknown>).values = vi.fn((v: unknown) => {
        (tx as unknown as { lastInsertValues: unknown }).lastInsertValues = v;
        return chaine;
      });
      (chaine as Record<string, unknown>).returning = vi.fn(async () => [{
        id: "billet-1",
        evenementId: "evt-1",
        contactId: null,
        prix: "10.00",
        source: "vitrine",
        statut: "confirme",
        rangListeAttente: null,
        tarifId: null,
        stripeSessionId: (tx as unknown as { lastInsertValues?: { stripeSessionId?: unknown } }).lastInsertValues?.stripeSessionId ?? null,
        stripePaymentIntentId: (tx as unknown as { lastInsertValues?: { stripePaymentIntentId?: unknown } }).lastInsertValues?.stripePaymentIntentId ?? null,
      }]);
      return chaine;
    }),
  };
  return tx;
});

vi.mock("@/db", () => ({
  db: {
    transaction: vi.fn(async (cb: (tx: typeof fakeTx) => Promise<unknown>) => cb(fakeTx)),
    select: vi.fn(() => {
      const chaine: Record<string, unknown> & Promise<unknown[]> = Object.assign(Promise.resolve([] as unknown[]), {} as Record<string, unknown>);
      (chaine as Record<string, unknown>).from = vi.fn(() => chaine);
      (chaine as Record<string, unknown>).where = vi.fn(() => chaine);
      (chaine as Record<string, unknown>).limit = vi.fn(() => chaine);
      return chaine;
    }),
  },
}));

vi.mock("@/lib/push", () => ({
  notifier: mocks.notifier,
}));

import {
  determinerStatutReservation,
  doitAlerterRemplissage,
  reserverBilletAvecGestionCapacite,
  SEUIL_ALERTE_REMPLISSAGE,
} from "./billetterie-anti-surreservation";

describe("determinerStatutReservation", () => {
  it("reste confirmé quand aucune capacité n'est configurée", () => {
    expect(determinerStatutReservation(null, 1000)).toBe("confirme");
  });

  it("confirme tant que la capacité n'est pas atteinte", () => {
    expect(determinerStatutReservation(100, 99)).toBe("confirme");
  });

  it("passe en liste d'attente dès que la capacité est atteinte", () => {
    expect(determinerStatutReservation(100, 100)).toBe("liste_attente");
  });

  it("passe en liste d'attente au-delà de la capacité (affluence simultanée)", () => {
    expect(determinerStatutReservation(100, 150)).toBe("liste_attente");
  });

  it("capacité à 0 : tout nouveau billet part directement en liste d'attente", () => {
    expect(determinerStatutReservation(0, 0)).toBe("liste_attente");
  });
});

describe("doitAlerterRemplissage", () => {
  it("n'alerte jamais sans capacité configurée", () => {
    expect(
      doitAlerterRemplissage({
        capacite: null,
        nombreConfirmesAvant: 1000,
        nombreConfirmesApres: 1001,
        misEnListeAttente: false,
        rangListeAttente: null,
      }),
    ).toBe(false);
  });

  it("alerte au franchissement du seuil de 85 %", () => {
    // 84/100 -> 85/100 : franchit le seuil exactement à cette vente.
    expect(
      doitAlerterRemplissage({
        capacite: 100,
        nombreConfirmesAvant: 84,
        nombreConfirmesApres: 85,
        misEnListeAttente: false,
        rangListeAttente: null,
      }),
    ).toBe(true);
    expect(SEUIL_ALERTE_REMPLISSAGE).toBe(0.85);
  });

  it("n'alerte pas une deuxième fois une fois le seuil déjà dépassé", () => {
    expect(
      doitAlerterRemplissage({
        capacite: 100,
        nombreConfirmesAvant: 90,
        nombreConfirmesApres: 91,
        misEnListeAttente: false,
        rangListeAttente: null,
      }),
    ).toBe(false);
  });

  it("n'alerte pas avant le seuil", () => {
    expect(
      doitAlerterRemplissage({
        capacite: 100,
        nombreConfirmesAvant: 50,
        nombreConfirmesApres: 60,
        misEnListeAttente: false,
        rangListeAttente: null,
      }),
    ).toBe(false);
  });

  it("alerte dès la toute première mise en liste d'attente", () => {
    expect(
      doitAlerterRemplissage({
        capacite: 100,
        nombreConfirmesAvant: 100,
        nombreConfirmesApres: 100,
        misEnListeAttente: true,
        rangListeAttente: 1,
      }),
    ).toBe(true);
  });

  it("n'alerte pas pour les suivants de la liste d'attente", () => {
    expect(
      doitAlerterRemplissage({
        capacite: 100,
        nombreConfirmesAvant: 100,
        nombreConfirmesApres: 100,
        misEnListeAttente: true,
        rangListeAttente: 2,
      }),
    ).toBe(false);
  });
});

describe("reserverBilletAvecGestionCapacite — références Stripe (T2-d)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Réinitialise le comportement par défaut du tx mock
    fakeTx.execute.mockResolvedValue([{ capacite: null }]);
    fakeTx.select.mockImplementation(() => {
      const chaine: Record<string, unknown> & Promise<unknown[]> = Object.assign(Promise.resolve([{ valeur: 0 }] as unknown[]), {} as Record<string, unknown>);
      (chaine as Record<string, unknown>).from = vi.fn(() => chaine);
      (chaine as Record<string, unknown>).where = vi.fn(() => chaine);
      return chaine;
    });
    fakeTx.insert.mockImplementation(() => {
      const chaine: Record<string, unknown> & Promise<unknown[]> = Object.assign(Promise.resolve([] as unknown[]), {} as Record<string, unknown>);
      (chaine as Record<string, unknown>).values = vi.fn((v: unknown) => {
        (fakeTx as unknown as { lastInsertValues: unknown }).lastInsertValues = v;
        return chaine;
      });
      (chaine as Record<string, unknown>).returning = vi.fn(async () => [{
        id: "billet-1",
        evenementId: "evt-1",
        contactId: "contact-1",
        prix: "25.50",
        source: "vitrine",
        statut: "confirme",
        rangListeAttente: null,
        tarifId: null,
        stripeSessionId: (fakeTx as unknown as { lastInsertValues?: { stripeSessionId?: unknown } }).lastInsertValues?.stripeSessionId ?? null,
        stripePaymentIntentId: (fakeTx as unknown as { lastInsertValues?: { stripePaymentIntentId?: unknown } }).lastInsertValues?.stripePaymentIntentId ?? null,
      }]);
      return chaine;
    });
  });

  it("persiste stripeSessionId et stripePaymentIntentId quand fournis (forme string)", async () => {
    const resultat = await reserverBilletAvecGestionCapacite({
      evenementId: "evt-1",
      contactId: "contact-1",
      prix: 25.5,
      source: "vitrine",
      quantite: 1,
      tarifId: null,
      stripeSessionId: "cs_test_123",
      stripePaymentIntentId: "pi_test_456",
    });

    expect(resultat).not.toBeNull();
    const values = (fakeTx as unknown as { lastInsertValues: Record<string, unknown> }).lastInsertValues;
    expect(values.stripeSessionId).toBe("cs_test_123");
    expect(values.stripePaymentIntentId).toBe("pi_test_456");
    expect(resultat?.billet.stripeSessionId).toBe("cs_test_123");
    expect(resultat?.billet.stripePaymentIntentId).toBe("pi_test_456");
  });

  it("met les références Stripe à null quand absentes (backward-compat billets legacy/invités)", async () => {
    const resultat = await reserverBilletAvecGestionCapacite({
      evenementId: "evt-1",
      contactId: "contact-1",
      prix: 10,
      source: "vitrine",
    });

    expect(resultat).not.toBeNull();
    const values = (fakeTx as unknown as { lastInsertValues: Record<string, unknown> }).lastInsertValues;
    expect(values.stripeSessionId).toBeNull();
    expect(values.stripePaymentIntentId).toBeNull();
  });

  it("accepte stripeSessionId présent sans payment_intent (null) — pas d'erreur", async () => {
    const resultat = await reserverBilletAvecGestionCapacite({
      evenementId: "evt-1",
      contactId: "contact-1",
      prix: 10,
      source: "vitrine",
      stripeSessionId: "cs_test_no_pi",
      stripePaymentIntentId: null,
    });

    expect(resultat).not.toBeNull();
    const values = (fakeTx as unknown as { lastInsertValues: Record<string, unknown> }).lastInsertValues;
    expect(values.stripeSessionId).toBe("cs_test_no_pi");
    expect(values.stripePaymentIntentId).toBeNull();
  });
});
