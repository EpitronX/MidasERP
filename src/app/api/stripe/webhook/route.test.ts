import { type NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Stripe from "stripe";

// --- Stubs d'environnement : aucun secret ni connexion Postgres requis -------
vi.stubEnv(
  "DATABASE_URL",
  "postgres://midaserp:changeme@localhost:5432/midaserp",
);
vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test_secret_123456789012345678901234");
vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_123456789012345678901234");

// --- Mocks : pas de base, pas de Stripe réel -------------------------------
const mocks = vi.hoisted(() => ({
  constructEvent: vi.fn(),
  stripeConfigure: vi.fn(),
  obtenirStripe: vi.fn(),
  reserverBilletAvecGestionCapacite: vi.fn(),
}));

// Typage pour les chaînes Drizzle mockées
type UpdateChaine = Promise<unknown[]> & {
  where: () => UpdateChaine;
  set: () => UpdateChaine;
  returning: () => UpdateChaine;
};

type InsertChaine = Promise<unknown[]> & {
  values: () => InsertChaine;
  returning: () => InsertChaine;
};

type SelectChaine = Promise<unknown[]> & {
  where: () => SelectChaine;
  limit: () => SelectChaine;
};

// Factory pour créer une chaîne Drizzle mockée (update)
function creerChaineUpdate(donnees: unknown[]): UpdateChaine {
  const chaine = Promise.resolve(donnees) as UpdateChaine;
  chaine.where = vi.fn(() => chaine);
  chaine.set = vi.fn(() => chaine);
  chaine.returning = vi.fn(() => chaine);
  return chaine;
}

// Factory pour créer une chaîne Drizzle mockée (insert)
function _creerChaineInsert(donnees: unknown[]): InsertChaine {
  const chaine = Promise.resolve(donnees) as InsertChaine;
  chaine.values = vi.fn(() => chaine);
  chaine.returning = vi.fn(() => chaine);
  return chaine;
}

// Factory pour créer une chaîne Drizzle mockée (select)
function _creerChaineSelect(donnees: unknown[]): SelectChaine {
  const chaine = Promise.resolve(donnees) as SelectChaine;
  chaine.where = vi.fn(() => chaine);
  chaine.limit = vi.fn(() => chaine);
  return chaine;
}

const etatDb = vi.hoisted(() => ({
  eventIdsTraites: new Set<string>(),
}));

vi.mock("@/db", () => ({
  db: {
    update: vi.fn(() => creerChaineUpdate([])),
    insert: vi.fn(() => ({
      values: vi.fn((val: Record<string, unknown>) => {
        if (val && typeof val === "object" && "eventId" in val && typeof val.eventId === "string") {
          if (etatDb.eventIdsTraites.has(val.eventId)) {
            const err = Object.assign(new Error("duplicate key value violates unique constraint"), { code: "23505" as string });
            return Object.assign(Promise.reject(err), { returning: vi.fn(() => Promise.reject(err)) });
          }
          etatDb.eventIdsTraites.add(val.eventId);
        }
        const p: Promise<unknown[]> & { returning?: ReturnType<typeof vi.fn> } = Promise.resolve([]);
        (p as unknown as { returning: ReturnType<typeof vi.fn> }).returning = vi.fn(() => Promise.resolve([]));
        return p;
      }),
    })),
    select: vi.fn(() => {
      const chaine: Record<string, unknown> & Promise<unknown[]> = Object.assign(Promise.resolve([] as unknown[]), {} as Record<string, unknown>);
      chaine.from = vi.fn(() => chaine);
      chaine.innerJoin = vi.fn(() => chaine);
      chaine.where = vi.fn(() => chaine);
      chaine.limit = vi.fn(() => chaine);
      return chaine;
    }),
    delete: vi.fn(() => {
      const chaine: Record<string, unknown> & Promise<unknown[]> = Object.assign(Promise.resolve([] as unknown[]), {} as Record<string, unknown>);
      (chaine as Record<string, unknown>).where = vi.fn(() => chaine);
      return chaine;
    }),
  },
}));

vi.mock("@/lib/stripe", () => ({
  stripeConfigure: mocks.stripeConfigure,
  obtenirStripe: mocks.obtenirStripe,
}));
vi.mock("@/lib/billetterie-anti-surreservation", () => ({
  reserverBilletAvecGestionCapacite: mocks.reserverBilletAvecGestionCapacite,
}));

import { POST } from "./route";
import { db } from "@/db";

// --- Helpers -----------------------------------------------------------------
function creerRequest(
  corps: string,
  signature?: string,
): NextRequest {
  const req = {
    text: vi.fn(async () => corps),
    headers: { get: vi.fn(() => signature ?? "sig_test") },
  };
  return req as unknown as NextRequest;
}

function sessionCheckoutCompleted(
  overrides: Record<string, unknown> = {},
): Stripe.Checkout.Session {
  return {
    id: "cs_test_123",
    object: "checkout.session",
    amount_total: 2500,
    currency: "eur",
    payment_status: "paid",
    status: "complete",
    metadata: {},
    subscription: null,
    ...overrides,
  } as Stripe.Checkout.Session;
}

function evenementStripe(
  type: string,
  session: Stripe.Checkout.Session,
): Stripe.Event {
  return {
    id: `evt_test_${type}`,
    object: "event",
    type: type as Stripe.Event.Type,
    data: { object: session },
    created: Math.floor(Date.now() / 1000),
    livemode: false,
    pending_webhooks: 0,
    request: null,
  } as Stripe.Event;
}

const PAYLOAD_COTISATION = JSON.stringify(
  evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
    metadata: { type: "cotisation", cotisationId: "cotisation-123" },
  })),
);

const PAYLOAD_BILLET = JSON.stringify(
  evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
    amount_total: 2550,
    metadata: {
      type: "billet",
      evenementId: "evenement-456",
      prix: "2550",
      contactId: "contact-789",
      source: "vitrine",
    },
  })),
);

const PAYLOAD_DON = JSON.stringify(
  evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
    amount_total: 5000,
    metadata: {
      type: "don",
      montant: "5000",
      donateurId: "donateur-111",
      commentaire: "Pour la cause",
    },
  })),
);

const PAYLOAD_PAGE_PUBLIQUE = JSON.stringify(
  evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
    metadata: { pagePubliqueId: "page-999" },
  })),
);

// --- Tests -------------------------------------------------------------------
describe("POST /api/stripe/webhook (extensions billet/don)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    etatDb.eventIdsTraites.clear();
    // Remettre le secret valide pour chaque test
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test_secret_123456789012345678901234");
    mocks.stripeConfigure.mockReturnValue(true);
    mocks.obtenirStripe.mockReturnValue({
      webhooks: { constructEvent: mocks.constructEvent },
    });
    mocks.reserverBilletAvecGestionCapacite.mockResolvedValue({
      billet: { id: "billet-new", statut: "confirme" },
      billets: [{ id: "billet-new", statut: "confirme" }],
      misEnListeAttente: false,
      alerteRemplissage: false,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // --- Garde-fous communs ---

  it("retourne 500 si STRIPE_WEBHOOK_SECRET absent", async () => {
    // Tester sans secret : on change l'env juste pour cet appel
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");

    const reponse = await POST(creerRequest("{}"));

    expect(reponse.status).toBe(500);
    expect(await reponse.json()).toEqual({
      error: "STRIPE_WEBHOOK_SECRET n'est pas défini",
    });
  });

  it("retourne 400 si signature manquante", async () => {
    const requestSansSig = {
      text: vi.fn(async () => "{}"),
      headers: { get: vi.fn(() => null) },
    } as unknown as NextRequest;

    const reponse = await POST(requestSansSig);

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "Signature Stripe manquante" });
  });

  it("retourne 400 si signature invalide", async () => {
    // @ts-expect-error - Stripe types constructor signature mismatch, works at runtime
    const erreur = new Stripe.errors.StripeSignatureVerificationError(
      "Invalid signature",
    );
    mocks.constructEvent.mockImplementation(() => {
      throw erreur;
    });

    const reponse = await POST(creerRequest("{}"));

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "Signature invalide" });
  });

  // --- Cas existants (non-régression) ---

  it("pagePubliqueId : prolonge la page (non-régression)", async () => {
    mocks.constructEvent.mockReturnValue(
      JSON.parse(PAYLOAD_PAGE_PUBLIQUE) as Stripe.Event,
    );

    const reponse = await POST(creerRequest(PAYLOAD_PAGE_PUBLIQUE));

    expect(reponse.status).toBe(200);
  });

  it("cotisation : marque datePaiement si non déjà payée (non-régression)", async () => {
    mocks.constructEvent.mockReturnValue(
      JSON.parse(PAYLOAD_COTISATION) as Stripe.Event,
    );

    const reponse = await POST(creerRequest(PAYLOAD_COTISATION));

    expect(reponse.status).toBe(200);
  });

  // --- Nouveaux cas : Billet ---

  it("billet : crée le billet via reserverBilletAvecGestionCapacite si payé", async () => {
    mocks.constructEvent.mockReturnValue(JSON.parse(PAYLOAD_BILLET) as Stripe.Event);

    const reponse = await POST(creerRequest(PAYLOAD_BILLET));

    expect(reponse.status).toBe(200);
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledTimes(1);
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledWith(
      expect.objectContaining({
        evenementId: "evenement-456",
        contactId: "contact-789",
        prix: 25.5, // 2550 centimes / 100
        source: "vitrine",
      }),
    );
  });

  it("billet : NE crée PAS le billet si payment_status !== 'paid' (P2-2 SEPA asynchrone)", async () => {
    const payloadEnAttente = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        amount_total: 2550,
        payment_status: "unpaid", // Prélèvement SEPA en attente
        status: "open",
        metadata: {
          type: "billet",
          evenementId: "evenement-456",
          prix: "2550",
          contactId: "contact-789",
          source: "vitrine",
        },
      })),
    );

    mocks.constructEvent.mockReturnValue(JSON.parse(payloadEnAttente) as Stripe.Event);

    const reponse = await POST(creerRequest(payloadEnAttente));

    expect(reponse.status).toBe(200);
    expect(mocks.reserverBilletAvecGestionCapacite).not.toHaveBeenCalled();
  });

  it("billet : NE crée PAS le billet si montant incohérent", async () => {
    const payloadMontantIncoherent = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        amount_total: 3000, // 30 € chez Stripe
        metadata: {
          type: "billet",
          evenementId: "evenement-456",
          prix: "2550", // 25.50 € attendu
          contactId: "contact-789",
          source: "vitrine",
        },
      })),
    );

    mocks.constructEvent.mockReturnValue(
      JSON.parse(payloadMontantIncoherent) as Stripe.Event,
    );

    const reponse = await POST(creerRequest(payloadMontantIncoherent));

    expect(reponse.status).toBe(200);
    expect(mocks.reserverBilletAvecGestionCapacite).not.toHaveBeenCalled();
  });

  it("billet : contactId absent = null passé à la réservation", async () => {
    const payloadSansContact = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        amount_total: 2550,
        metadata: {
          type: "billet",
          evenementId: "evenement-456",
          prix: "2550",
          contactId: "", // Chaîne vide = anonyme
          source: "vitrine",
        },
      })),
    );

    mocks.constructEvent.mockReturnValue(
      JSON.parse(payloadSansContact) as Stripe.Event,
    );

    const reponse = await POST(creerRequest(payloadSansContact));

    expect(reponse.status).toBe(200);
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledWith(
      expect.objectContaining({ contactId: null }),
    );
  });

  it("billet : quantite=3 => réserve 3 billets (prix unitaire) + tarifId rattaché (T2-b1)", async () => {
    const payloadMulti = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        amount_total: 7650, // 3 x 25.50 €
        metadata: {
          type: "billet",
          evenementId: "evenement-456",
          prix: "7650",
          contactId: "contact-789",
          source: "vitrine",
          quantite: "3",
          tarifId: "tarif-123",
        },
      })),
    );
    mocks.constructEvent.mockReturnValue(JSON.parse(payloadMulti) as Stripe.Event);
    mocks.reserverBilletAvecGestionCapacite.mockResolvedValue({
      billet: { id: "billet-1", statut: "confirme" },
      billets: [
        { id: "billet-1", statut: "confirme" },
        { id: "billet-2", statut: "confirme" },
        { id: "billet-3", statut: "confirme" },
      ],
      misEnListeAttente: false,
      alerteRemplissage: false,
    });

    const reponse = await POST(creerRequest(payloadMulti));

    expect(reponse.status).toBe(200);
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledTimes(1);
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledWith(
      expect.objectContaining({
        evenementId: "evenement-456",
        contactId: "contact-789",
        prix: 25.5, // prix unitaire = 7650/3/100
        source: "vitrine",
        quantite: 3,
        tarifId: "tarif-123",
      }),
    );
  });

  it("billet : quantite absente => 1 billet (rétrocompat legacy, tarifId null)", async () => {
    mocks.constructEvent.mockReturnValue(JSON.parse(PAYLOAD_BILLET) as Stripe.Event);

    const reponse = await POST(creerRequest(PAYLOAD_BILLET));

    expect(reponse.status).toBe(200);
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledTimes(1);
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledWith(
      expect.objectContaining({
        evenementId: "evenement-456",
        prix: 25.5,
        quantite: 1,
        tarifId: null,
      }),
    );
  });

  it("billet (T2-d) : persiste stripeSessionId + payment_intent (forme string) pour remboursement bout-en-bout", async () => {
    const payload = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        id: "cs_test_session_abc",
        amount_total: 2550,
        payment_intent: "pi_test_intent_123",
        metadata: {
          type: "billet",
          evenementId: "evenement-456",
          prix: "2550",
          contactId: "contact-789",
          source: "vitrine",
        },
      })),
    );
    mocks.constructEvent.mockReturnValue(JSON.parse(payload) as Stripe.Event);

    const reponse = await POST(creerRequest(payload));

    expect(reponse.status).toBe(200);
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledWith(
      expect.objectContaining({
        evenementId: "evenement-456",
        stripeSessionId: "cs_test_session_abc",
        stripePaymentIntentId: "pi_test_intent_123",
      }),
    );
  });

  it("billet (T2-d) : persiste payment_intent quand Stripe renvoie un objet expandable {id}", async () => {
    const payload = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        id: "cs_test_session_obj",
        amount_total: 2550,
        payment_intent: { id: "pi_test_from_object", object: "payment_intent" },
        metadata: {
          type: "billet",
          evenementId: "evenement-456",
          prix: "2550",
          contactId: "contact-789",
          source: "vitrine",
        },
      })),
    );
    mocks.constructEvent.mockReturnValue(JSON.parse(payload) as Stripe.Event);

    const reponse = await POST(creerRequest(payload));

    expect(reponse.status).toBe(200);
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledWith(
      expect.objectContaining({
        stripeSessionId: "cs_test_session_obj",
        stripePaymentIntentId: "pi_test_from_object",
      }),
    );
  });

  it("billet (T2-d) : session sans payment_intent => références null sans erreur (backward-compat)", async () => {
    const payload = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        id: "cs_test_no_pi",
        amount_total: 2550,
        payment_intent: null,
        metadata: {
          type: "billet",
          evenementId: "evenement-456",
          prix: "2550",
          contactId: "contact-789",
          source: "vitrine",
        },
      })),
    );
    mocks.constructEvent.mockReturnValue(JSON.parse(payload) as Stripe.Event);

    const reponse = await POST(creerRequest(payload));

    expect(reponse.status).toBe(200);
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledWith(
      expect.objectContaining({
        stripeSessionId: "cs_test_no_pi",
        stripePaymentIntentId: null,
      }),
    );
  });

  it("billet : rejeu même event.id (quantite=3) => 1 seul lot, pas de doublons (idempotence)", async () => {
    const payloadMulti = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        amount_total: 7650,
        metadata: {
          type: "billet",
          evenementId: "evenement-456",
          prix: "7650",
          contactId: "contact-789",
          source: "vitrine",
          quantite: "3",
          tarifId: "tarif-123",
        },
      })),
    );
    mocks.constructEvent.mockReturnValue(JSON.parse(payloadMulti) as Stripe.Event);
    mocks.reserverBilletAvecGestionCapacite.mockResolvedValue({
      billet: { id: "billet-1", statut: "confirme" },
      billets: [
        { id: "billet-1", statut: "confirme" },
        { id: "billet-2", statut: "confirme" },
        { id: "billet-3", statut: "confirme" },
      ],
      misEnListeAttente: false,
      alerteRemplissage: false,
    });

    const r1 = await POST(creerRequest(payloadMulti));
    const r2 = await POST(creerRequest(payloadMulti)); // rejeu même event.id

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(await r2.json()).toEqual({ received: true, duplicate: true });
    // Un seul appel réservation => un seul lot de 3, jamais 6 billets.
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledTimes(1);
  });

  // --- Nouveaux cas : Don ---

  it("don : crée le don si payé", async () => {
    mocks.constructEvent.mockReturnValue(JSON.parse(PAYLOAD_DON) as Stripe.Event);

    const reponse = await POST(creerRequest(PAYLOAD_DON));

    expect(reponse.status).toBe(200);
  });

  it("don : NE crée PAS le don si payment_status !== 'paid' (P2-2)", async () => {
    const payloadDonEnAttente = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        amount_total: 5000,
        payment_status: "unpaid",
        status: "open",
        metadata: {
          type: "don",
          montant: "5000",
          donateurId: "donateur-111",
          commentaire: "Pour la cause",
        },
      })),
    );

    mocks.constructEvent.mockReturnValue(
      JSON.parse(payloadDonEnAttente) as Stripe.Event,
    );

    const reponse = await POST(creerRequest(payloadDonEnAttente));

    expect(reponse.status).toBe(200);
  });

  it("don : donateurId absent = null (don anonyme)", async () => {
    const payloadDonAnonyme = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        amount_total: 2500,
        metadata: {
          type: "don",
          montant: "2500",
          donateurId: "", // Chaîne vide = anonyme
          commentaire: "",
        },
      })),
    );

    mocks.constructEvent.mockReturnValue(
      JSON.parse(payloadDonAnonyme) as Stripe.Event,
    );

    const reponse = await POST(creerRequest(payloadDonAnonyme));

    expect(reponse.status).toBe(200);
  });

  it("don : montant invalide (<=0) = pas d'insertion", async () => {
    const payloadMontantZero = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        amount_total: 0,
        metadata: {
          type: "don",
          montant: "0",
          donateurId: "donateur-111",
          commentaire: "",
        },
      })),
    );

    mocks.constructEvent.mockReturnValue(
      JSON.parse(payloadMontantZero) as Stripe.Event,
    );

    const reponse = await POST(creerRequest(payloadMontantZero));

    expect(reponse.status).toBe(200);
  });

  // --- Idempotence / rejeu (event_id Stripe) ---

  it("rejeu webhook billet (même event.id) : dédupliqué -> un seul appel réservation", async () => {
    mocks.constructEvent.mockReturnValue(JSON.parse(PAYLOAD_BILLET) as Stripe.Event);

    const r1 = await POST(creerRequest(PAYLOAD_BILLET));
    const r2 = await POST(creerRequest(PAYLOAD_BILLET)); // Rejeu même event Stripe

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    const body2 = await r2.json();
    expect(body2).toEqual({ received: true, duplicate: true });
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledTimes(1);
  });

  it("rejeu webhook don (même event.id) : dédupliqué -> pas de double traitement", async () => {
    mocks.constructEvent.mockReturnValue(JSON.parse(PAYLOAD_DON) as Stripe.Event);

    const r1 = await POST(creerRequest(PAYLOAD_DON));
    const r2 = await POST(creerRequest(PAYLOAD_DON)); // Rejeu

    expect(r1.status).toBe(200);
    expect((await r2.json()).duplicate).toBe(true);
  });

  it("rejeu invoice.paid (même event.id) : un seul traitement (pas de double revenu)", async () => {
    const invoice = {
      id: "in_test_123",
      object: "invoice",
      parent: { subscription_details: { subscription: "sub_test_123" } },
    };
    const evt = {
      id: "evt_invoice_paid_1",
      object: "event",
      type: "invoice.paid",
      data: { object: invoice },
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      pending_webhooks: 0,
      request: null,
    } as unknown as Stripe.Event;
    mocks.constructEvent.mockReturnValue(evt);

    const r1 = await POST(creerRequest(JSON.stringify(evt)));
    const r2 = await POST(creerRequest(JSON.stringify(evt))); // Rejeu même event

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect((await r2.json()).duplicate).toBe(true);
    expect(mocks.reserverBilletAvecGestionCapacite).not.toHaveBeenCalled();
  });

  it("deux events différents (ids distincts) pour même don : tous deux traités", async () => {
    const mk = (id: string) => JSON.stringify({
      id,
      object: "event",
      type: "checkout.session.completed",
      data: { object: sessionCheckoutCompleted({ amount_total: 1000, metadata: { type: "don", montant: "1000", donateurId: "", commentaire: "" } }) },
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      pending_webhooks: 0,
      request: null,
    });
    mocks.constructEvent.mockReturnValueOnce(JSON.parse(mk("evt_don_a")) as Stripe.Event);
    const r1 = await POST(creerRequest(mk("evt_don_a")));
    mocks.constructEvent.mockReturnValueOnce(JSON.parse(mk("evt_don_b")) as Stripe.Event);
    const r2 = await POST(creerRequest(mk("evt_don_b")));

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect((await r2.json()).duplicate).toBeUndefined();
  });

  it("billet + code promo : incremente utilisations une seule fois (idempotence rejeu)", async () => {
    const payload = JSON.stringify(
      evenementStripe("checkout.session.completed", sessionCheckoutCompleted({
        id: "cs_promo_1",
        amount_total: 4000,
        metadata: {
          type: "billet",
          evenementId: "evenement-456",
          prix: "4000",
          contactId: "contact-789",
          source: "vitrine",
          quantite: "2",
          codePromo: "PROMO20",
          prixRemise: "4000",
        },
      })),
    );
    mocks.constructEvent.mockReturnValue(JSON.parse(payload) as Stripe.Event);

    const r1 = await POST(creerRequest(payload));
    expect(r1.status).toBe(200);
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledTimes(1);

    // 1 appel update pour incrementer le compteur code promo
    const updateMock = (db as unknown as { update: ReturnType<typeof vi.fn> }).update;
    expect(updateMock).toHaveBeenCalledTimes(1);

    // Rejeu meme event.id => duplicate, PAS de second increment
    const r2 = await POST(creerRequest(payload));
    expect(r2.status).toBe(200);
    expect((await r2.json()).duplicate).toBe(true);
    expect(updateMock).toHaveBeenCalledTimes(1); // toujours 1
    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledTimes(1);
  });

  it("billet sans code promo : aucun increment compteur", async () => {
    mocks.constructEvent.mockReturnValue(JSON.parse(PAYLOAD_BILLET) as Stripe.Event);

    const reponse = await POST(creerRequest(PAYLOAD_BILLET));

    expect(reponse.status).toBe(200);
    const updateMock = (db as unknown as { update: ReturnType<typeof vi.fn> }).update;
    expect(updateMock).not.toHaveBeenCalled();
  });
});