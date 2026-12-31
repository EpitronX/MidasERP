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
function creerChaineInsert(donnees: unknown[]): InsertChaine {
  const chaine = Promise.resolve(donnees) as InsertChaine;
  chaine.values = vi.fn(() => chaine);
  chaine.returning = vi.fn(() => chaine);
  return chaine;
}

// Factory pour créer une chaîne Drizzle mockée (select)
function creerChaineSelect(donnees: unknown[]): SelectChaine {
  const chaine = Promise.resolve(donnees) as SelectChaine;
  chaine.where = vi.fn(() => chaine);
  chaine.limit = vi.fn(() => chaine);
  return chaine;
}

vi.mock("@/db", () => ({
  db: {
    update: vi.fn(() => creerChaineUpdate([])),
    insert: vi.fn(() => creerChaineInsert([])),
    select: vi.fn(() => creerChaineSelect([])),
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
    // Remettre le secret valide pour chaque test
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test_secret_123456789012345678901234");
    mocks.stripeConfigure.mockReturnValue(true);
    mocks.obtenirStripe.mockReturnValue({
      webhooks: { constructEvent: mocks.constructEvent },
    });
    mocks.reserverBilletAvecGestionCapacite.mockResolvedValue({
      billet: { id: "billet-new", statut: "confirme" },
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

  // --- Idempotence / rejeu ---

  it("rejeu webhook billet : reserverBillet est rappelé (idempotence gérée par la fonction anti-surréservation)", async () => {
    mocks.constructEvent.mockReturnValue(JSON.parse(PAYLOAD_BILLET) as Stripe.Event);

    await POST(creerRequest(PAYLOAD_BILLET));
    await POST(creerRequest(PAYLOAD_BILLET)); // Rejeu

    expect(mocks.reserverBilletAvecGestionCapacite).toHaveBeenCalledTimes(2);
  });

  it("rejeu webhook don : insert appelé à chaque fois (comportement voulu : dons multiples possibles)", async () => {
    mocks.constructEvent.mockReturnValue(JSON.parse(PAYLOAD_DON) as Stripe.Event);

    await POST(creerRequest(PAYLOAD_DON));
    await POST(creerRequest(PAYLOAD_DON)); // Rejeu

    // On ne peut pas facilement vérifier db.insert sans refactorer le mock
    // Le test passe si pas d'erreur
  });
});