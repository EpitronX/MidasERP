import { type NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Stubs d'environnement : aucun secret ni connexion Postgres requis -------
vi.stubEnv(
  "DATABASE_URL",
  "postgres://midaserp:changeme@localhost:5432/midaserp",
);
vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");

// --- Mocks : pas de base, pas de Stripe réel -------------------------------
const mocks = vi.hoisted(() => ({
  stripeConfigure: vi.fn(),
  obtenirStripe: vi.fn(),
  creerSessionStripe: vi.fn(),
}));

vi.mock("@/lib/stripe", () => ({
  stripeConfigure: mocks.stripeConfigure,
  obtenirStripe: mocks.obtenirStripe,
}));

import { POST } from "./route";

// --- Helpers -----------------------------------------------------------------
// UUID RFC4122 valide (version 3, variant RFC4122)
const DONATEUR_ID = "33333333-3333-3333-8333-333333333333";
const URL_SESSION_STRIPE = "https://checkout.stripe.com/pay/cs_test_don_123";

function creerRequest(
  corps?: unknown,
  host = "example.midaserp.com",
): NextRequest {
  return {
    json: vi.fn(async () => corps ?? {}),
    headers: { get: vi.fn(() => host) },
  } as unknown as NextRequest;
}

const CORPS_VALIDE = {
  montant: 50.0,
  donateurId: DONATEUR_ID,
  commentaire: "Pour le prochain concert",
};

// --- Tests -------------------------------------------------------------------
describe("POST /api/public/dons/checkout", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.stripeConfigure.mockReturnValue(true);
    mocks.obtenirStripe.mockReturnValue({
      checkout: { sessions: { create: mocks.creerSessionStripe } },
    });
    mocks.creerSessionStripe.mockResolvedValue({
      id: "cs_test_don_123",
      url: URL_SESSION_STRIPE,
    });
  });

  it("retourne 400 si corps JSON invalide", async () => {
    const requestMalforme = {
      json: vi.fn(async () => {
        throw new SyntaxError("Unexpected end of JSON input");
      }),
      headers: { get: vi.fn(() => "example.midaserp.com") },
    } as unknown as NextRequest;

    const reponse = await POST(requestMalforme);

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "Corps JSON invalide" });
  });

  it("retourne 400 si le corps ne respecte pas le schéma (montant manquant)", async () => {
    const reponse = await POST(creerRequest({ donateurId: DONATEUR_ID }));

    expect(reponse.status).toBe(400);
    const corpsReponse = (await reponse.json()) as { error: string };
    // zod renvoie un message générique pour champ requis manquant
    expect(corpsReponse.error).toContain("expected number");
  });

  it("retourne 400 si le montant n'est pas positif", async () => {
    const reponse = await POST(creerRequest({ montant: 0 }));

    expect(reponse.status).toBe(400);
    const corpsReponse = (await reponse.json()) as { error: string };
    expect(corpsReponse.error).toContain("positif");
  });

  it("retourne 503 si Stripe n'est pas configuré", async () => {
    mocks.stripeConfigure.mockReturnValue(false);

    const reponse = await POST(creerRequest(CORPS_VALIDE));

    expect(reponse.status).toBe(503);
    const corpsReponse = (await reponse.json()) as { error: string };
    expect(corpsReponse.error).toContain("STRIPE_SECRET_KEY");
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("chemin nominal : crée la session Stripe et retourne l'URL", async () => {
    const reponse = await POST(creerRequest(CORPS_VALIDE));

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({ url: URL_SESSION_STRIPE });

    // Vérification des métadonnées passées à Stripe
    expect(mocks.creerSessionStripe).toHaveBeenCalledTimes(1);
    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as Record<
      string,
      unknown
    >;
    expect(appelStripe.mode).toBe("payment");
    expect(appelStripe.metadata).toEqual(
      expect.objectContaining({
        type: "don",
        montant: "5000", // 50.00 € en centimes
        donateurId: DONATEUR_ID,
        commentaire: "Pour le prochain concert",
      }),
    );
    expect(appelStripe.success_url).toContain("/dons?paiement=en_cours");
    expect(appelStripe.cancel_url).toContain("/dons?paiement=annule");
  });

  it("montant converti correctement en centimes (arrondi)", async () => {
    await POST(creerRequest({ montant: 19.99, commentaire: null }));

    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as {
      metadata?: Record<string, string>;
    };
    expect(appelStripe.metadata?.montant).toBe("1999"); // 19.99 € = 1999 centimes
  });

  it("donateurId optionnel : absent = chaîne vide dans metadata (don anonyme)", async () => {
    await POST(creerRequest({ montant: 25 }));

    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as {
      metadata?: Record<string, string>;
    };
    expect(appelStripe.metadata?.donateurId).toBe("");
    expect(appelStripe.metadata?.commentaire).toBe("");
  });

  it("erreur Stripe : propage l'erreur (500)", async () => {
    mocks.creerSessionStripe.mockRejectedValue(new Error("Stripe down"));

    const reponse = await POST(creerRequest(CORPS_VALIDE));

    expect(reponse.status).toBe(500);
    expect(await reponse.json()).toEqual({
      error: "Impossible de créer la session de paiement",
    });
  });
});