import { type NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("DATABASE_URL", "postgres://midaserp:changeme@localhost:5432/midaserp");
vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");

const mocks = vi.hoisted(() => ({
  verifierJetonSession: vi.fn(),
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(),
  consignerAudit: vi.fn(),
  stripeConfigure: vi.fn(),
  obtenirStripe: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  verifierJetonSession: mocks.verifierJetonSession,
}));
vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
    insert: mocks.insert,
    update: mocks.update,
    transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/stripe", () => ({
  stripeConfigure: mocks.stripeConfigure,
  obtenirStripe: mocks.obtenirStripe,
}));
vi.mock("@/lib/audit", () => ({
  consignerAudit: mocks.consignerAudit,
}));

import { POST } from "./route";

const BILLET_ID = "11111111-1111-4111-8111-111111111111";
const SESSION_STRIPE_ID = "cs_test_billet_123";
const PAYMENT_INTENT_ID = "pi_billet_123";

type MethodesChaine<T> = {
  from: () => Chaine<T>;
  where: () => Chaine<T>;
  limit: () => Chaine<T>;
  set: () => Chaine<T>;
  values: () => Chaine<T>;
  returning: () => Chaine<T>;
};
type Chaine<T> = Promise<T> & MethodesChaine<T>;

function construireChaine<T>(donnees: T): Chaine<T> {
  const chaine = Promise.resolve(donnees) as Chaine<T>;
  chaine.from = vi.fn(() => chaine);
  chaine.where = vi.fn(() => chaine);
  chaine.limit = vi.fn(() => chaine);
  chaine.set = vi.fn(() => chaine);
  chaine.values = vi.fn(() => chaine);
  chaine.returning = vi.fn(() => chaine);
  return chaine;
}

function creerRequest(options: { session?: boolean } = {}) {
  const avecSession = options.session ?? true;
  return {
    cookies: {
      get: () => (avecSession ? { value: "jeton-de-session-valide" } : undefined),
    },
    json: vi.fn(async () => ({})),
    text: vi.fn(async () => ""),
    headers: { get: vi.fn(() => null) },
    nextUrl: { pathname: "/api/billets/rembourser" },
  } as unknown as NextRequest;
}

function creerParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

function definirSession(role: string) {
  mocks.verifierJetonSession.mockReturnValue({
    userId: "99999999-9999-9999-9999-999999999999",
    role,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
  });
}

function billet(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: BILLET_ID,
    statut: "confirme",
    prix: "25.00",
    stripeSessionId: SESSION_STRIPE_ID,
    stripePaymentIntentId: null as string | null,
    ...overrides,
  };
}

function creerStripe() {
  return {
    checkout: { sessions: { retrieve: vi.fn() } },
    refunds: { create: vi.fn() },
  };
}

type TxEspion = { select: typeof mocks.select; insert: typeof mocks.insert; update: typeof mocks.update };
let txEspion: TxEspion;

describe("POST /api/billets/[id]/rembourser", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("DATABASE_URL", "postgres://midaserp:changeme@localhost:5432/midaserp");
    vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
    txEspion = { select: mocks.select, insert: mocks.insert, update: mocks.update };
    mocks.transaction.mockImplementation(async (fn: (tx: TxEspion) => Promise<unknown>) => fn(txEspion));
    mocks.stripeConfigure.mockReturnValue(true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("retourne 401 sans session", async () => {
    const reponse = await POST(creerRequest({ session: false }), creerParams(BILLET_ID));
    expect(reponse.status).toBe(401);
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 403 pour un role sans droit billets:ecriture", async () => {
    definirSession("pilotage");
    const reponse = await POST(creerRequest(), creerParams(BILLET_ID));
    expect(reponse.status).toBe(403);
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 404 sur id non-UUID", async () => {
    definirSession("gestionnaire");
    const reponse = await POST(creerRequest(), creerParams("pas-un-uuid"));
    expect(reponse.status).toBe(404);
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 404 si billet introuvable", async () => {
    definirSession("gestionnaire");
    mocks.select.mockReturnValueOnce(construireChaine([]));
    const reponse = await POST(creerRequest(), creerParams(BILLET_ID));
    expect(reponse.status).toBe(404);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("retourne 409 si deja rembourse (ligne existante)", async () => {
    definirSession("gestionnaire");
    const stripe = creerStripe();
    mocks.obtenirStripe.mockReturnValue(stripe);
    // select billet
    mocks.select.mockReturnValueOnce(construireChaine([billet()]));
    // select remboursement existant
    mocks.select.mockReturnValueOnce(construireChaine([{ id: "r1" }]));
    const reponse = await POST(creerRequest(), creerParams(BILLET_ID));
    expect(reponse.status).toBe(409);
    expect(await reponse.json()).toEqual({ error: "Ce billet a déjà été remboursé" });
    expect(stripe.refunds.create).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("retourne 400 si billet non confirme", async () => {
    definirSession("gestionnaire");
    mocks.select.mockReturnValueOnce(construireChaine([billet({ statut: "annule" })]));
    mocks.select.mockReturnValueOnce(construireChaine([]));
    const reponse = await POST(creerRequest(), creerParams(BILLET_ID));
    expect(reponse.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("retourne 409 si aucune reference Stripe", async () => {
    definirSession("gestionnaire");
    mocks.select.mockReturnValueOnce(
      construireChaine([billet({ stripeSessionId: null, stripePaymentIntentId: null })]),
    );
    mocks.select.mockReturnValueOnce(construireChaine([]));
    const reponse = await POST(creerRequest(), creerParams(BILLET_ID));
    expect(reponse.status).toBe(409);
    expect((await reponse.json()).error).toMatch(/référence de paiement Stripe/i);
  });

  it("retourne 503 si Stripe non configure", async () => {
    definirSession("administrateur");
    mocks.stripeConfigure.mockReturnValue(false);
    mocks.select.mockReturnValueOnce(construireChaine([billet()]));
    mocks.select.mockReturnValueOnce(construireChaine([]));
    const reponse = await POST(creerRequest(), creerParams(BILLET_ID));
    expect(reponse.status).toBe(503);
    expect(mocks.obtenirStripe).not.toHaveBeenCalled();
  });

  it("rembourse avec idempotencyKey derivee du billet et persiste la trace", async () => {
    definirSession("gestionnaire");
    const stripe = creerStripe();
    stripe.checkout.sessions.retrieve.mockResolvedValue({ payment_intent: PAYMENT_INTENT_ID });
    stripe.refunds.create.mockResolvedValue({ id: "re_billet_123" });
    mocks.obtenirStripe.mockReturnValue(stripe);

    // select billet, select remboursement existant
    mocks.select
      .mockReturnValueOnce(construireChaine([billet()]))
      .mockReturnValueOnce(construireChaine([]));

    // tx: update billet returning, insert remboursement returning
    const chaineUpdate = construireChaine([{ id: BILLET_ID, statut: "rembourse", prix: "25.00" }]);
    const chaineInsert = construireChaine([
      { id: "rb1", stripeRefundId: "re_billet_123", montantCentimes: 2500, remburseLe: new Date() },
    ]);
    mocks.update.mockReturnValue(chaineUpdate);
    mocks.insert.mockReturnValue(chaineInsert);

    const reponse = await POST(creerRequest(), creerParams(BILLET_ID));

    expect(reponse.status).toBe(200);
    const corps = await reponse.json();
    expect(corps.statut).toBe("rembourse");
    expect(corps.stripeRefundId).toBe("re_billet_123");
    expect(corps.montantCentimes).toBe(2500);

    // Idempotence Stripe : cle derivee du billet
    expect(stripe.refunds.create).toHaveBeenCalledWith(
      { payment_intent: PAYMENT_INTENT_ID },
      { idempotencyKey: `remboursement-billet-${BILLET_ID}` },
    );

    // Transaction : update + insert + audit dans le meme tx
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.consignerAudit).toHaveBeenCalledTimes(1);
    expect(mocks.consignerAudit.mock.calls[0][0]).toBe(txEspion);
    const audit = mocks.consignerAudit.mock.calls[0][2];
    expect(audit).toEqual(
      expect.objectContaining({
        action: "modification",
        table: "billets",
        entiteId: BILLET_ID,
        apres: expect.objectContaining({ statut: "rembourse", stripeRefundId: "re_billet_123" }),
      }),
    );

    // Insert remboursement trace
    expect(chaineInsert.values).toHaveBeenCalledWith(
      expect.objectContaining({
        billetId: BILLET_ID,
        stripeRefundId: "re_billet_123",
        montantCentimes: 2500,
        parUtilisateurId: "99999999-9999-9999-9999-999999999999",
      }),
    );
  });

  it("utilise stripePaymentIntentId directement si present (sans retrieve session)", async () => {
    definirSession("administrateur");
    const stripe = creerStripe();
    stripe.refunds.create.mockResolvedValue({ id: "re_direct" });
    mocks.obtenirStripe.mockReturnValue(stripe);

    mocks.select
      .mockReturnValueOnce(construireChaine([billet({ stripeSessionId: null, stripePaymentIntentId: PAYMENT_INTENT_ID })]))
      .mockReturnValueOnce(construireChaine([]));
    mocks.update.mockReturnValue(construireChaine([{ id: BILLET_ID, statut: "rembourse", prix: "25.00" }]));
    mocks.insert.mockReturnValue(construireChaine([{ id: "rb2", stripeRefundId: "re_direct", montantCentimes: 2500, remburseLe: new Date() }]));

    const reponse = await POST(creerRequest(), creerParams(BILLET_ID));
    expect(reponse.status).toBe(200);
    expect(stripe.checkout.sessions.retrieve).not.toHaveBeenCalled();
    expect(stripe.refunds.create).toHaveBeenCalledWith(
      { payment_intent: PAYMENT_INTENT_ID },
      { idempotencyKey: `remboursement-billet-${BILLET_ID}` },
    );
  });

  it("retourne 502 sans ecriture si Stripe refund echoue", async () => {
    definirSession("gestionnaire");
    const stripe = creerStripe();
    stripe.checkout.sessions.retrieve.mockResolvedValue({ payment_intent: PAYMENT_INTENT_ID });
    stripe.refunds.create.mockRejectedValue(new Error("card_declined"));
    mocks.obtenirStripe.mockReturnValue(stripe);

    mocks.select
      .mockReturnValueOnce(construireChaine([billet()]))
      .mockReturnValueOnce(construireChaine([]));

    const reponse = await POST(creerRequest(), creerParams(BILLET_ID));
    expect(reponse.status).toBe(502);
    expect((await reponse.json()).error).toMatch(/card_declined/);
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("retourne 409 sur course concurrente (garde statut WHERE)", async () => {
    definirSession("gestionnaire");
    const stripe = creerStripe();
    stripe.checkout.sessions.retrieve.mockResolvedValue({ payment_intent: PAYMENT_INTENT_ID });
    stripe.refunds.create.mockResolvedValue({ id: "re_race" });
    mocks.obtenirStripe.mockReturnValue(stripe);

    mocks.select
      .mockReturnValueOnce(construireChaine([billet()]))
      .mockReturnValueOnce(construireChaine([]));
    // update retourne rien (conflit)
    mocks.update.mockReturnValue(construireChaine([]));

    const reponse = await POST(creerRequest(), creerParams(BILLET_ID));
    expect(reponse.status).toBe(409);
    expect(stripe.refunds.create).toHaveBeenCalledTimes(1);
    expect(mocks.consignerAudit).not.toHaveBeenCalled();
  });
});
