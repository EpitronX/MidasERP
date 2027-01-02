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
  select: vi.fn(),
  obtenirStripe: vi.fn(),
  stripeConfigure: vi.fn(),
  creerSessionStripe: vi.fn(),
}));

vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
  },
}));
vi.mock("@/lib/stripe", () => ({
  stripeConfigure: mocks.stripeConfigure,
  obtenirStripe: mocks.obtenirStripe,
}));

import { POST } from "./route";

// --- Helpers -----------------------------------------------------------------
// UUID RFC4122 valides (variant 8 = 1000 binaire, version 1 ou 4)
const EVENEMENT_ID = "11111111-1111-1111-8111-111111111111"; // version 1, variant RFC4122
const CONTACT_ID = "22222222-2222-2222-8222-222222222222"; // version 2, variant RFC4122
const URL_SESSION_STRIPE = "https://checkout.stripe.com/pay/cs_test_billet_123";

// Typage pour les chaînes Drizzle mockées (comme dans les tests store)
type MethodesChaine<T> = {
  from: () => Chaine<T>;
  where: () => Chaine<T>;
  limit: () => Chaine<T>;
};
type Chaine<T> = Promise<T> & MethodesChaine<T>;

function construireChaine<T>(donnees: T): Chaine<T> {
  const chaine = Promise.resolve(donnees) as Chaine<T>;
  chaine.from = vi.fn(() => chaine);
  chaine.where = vi.fn(() => chaine);
  chaine.limit = vi.fn(() => chaine);
  return chaine;
}

function creerRequest(
  corps?: unknown,
  host = "example.midaserp.com",
): NextRequest {
  return {
    json: vi.fn(async () => corps ?? {}),
    headers: { get: vi.fn(() => host) },
  } as unknown as NextRequest;
}

function evenementEnBase(overrides: Record<string, unknown> = {}) {
  return {
    id: EVENEMENT_ID,
    nom: "Concert Test",
    date: "2026-12-31",
    statut: "prevu",
    archive: false,
    capacite: 100,
    ...overrides,
  };
}

const CORPS_VALIDE = {
  prix: 25.5,
  contactId: CONTACT_ID,
  source: "vitrine",
};

const PARAMS = { params: Promise.resolve({ evenementId: EVENEMENT_ID }) };

// --- Tests -------------------------------------------------------------------
describe("POST /api/public/billetterie/[evenementId]/checkout", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.stripeConfigure.mockReturnValue(true);
    mocks.obtenirStripe.mockReturnValue({
      checkout: { sessions: { create: mocks.creerSessionStripe } },
    });
    mocks.creerSessionStripe.mockResolvedValue({
      id: "cs_test_billet_123",
      url: URL_SESSION_STRIPE,
    });
  });

  it("retourne 400 si evenementId invalide (pas un UUID)", async () => {
    const reponse = await POST(
      creerRequest(CORPS_VALIDE),
      { params: Promise.resolve({ evenementId: "pas-un-uuid" }) },
    );

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "Identifiant d'événement invalide" });
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 400 si corps JSON invalide", async () => {
    const requestMalforme = {
      json: vi.fn(async () => {
        throw new SyntaxError("Unexpected end of JSON input");
      }),
      headers: { get: vi.fn(() => "example.midaserp.com") },
    } as unknown as NextRequest;

    const reponse = await POST(requestMalforme, PARAMS);

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "Corps JSON invalide" });
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 400 si le corps ne respecte pas le schéma (prix manquant)", async () => {
    const reponse = await POST(creerRequest({ contactId: CONTACT_ID }), PARAMS);

    expect(reponse.status).toBe(400);
    const corpsReponse = (await reponse.json()) as { error: string };
    // zod renvoie un message générique pour champ requis manquant
    expect(corpsReponse.error).toContain("expected number");
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 404 si l'événement n'existe pas", async () => {
    mocks.select.mockReturnValue(construireChaine([]));

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({
      error: "Événement introuvable ou non disponible à la vente",
    });
  });

  it("retourne 404 si l'événement est archivé", async () => {
    // La requête filtre sur archive=false, donc un événement archivé ne sera pas trouvé
    mocks.select.mockReturnValue(construireChaine([]));

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({
      error: "Événement introuvable ou non disponible à la vente",
    });
  });

  it("retourne 404 si l'événement est annulé (statut !== 'prevu')", async () => {
    // La requête filtre sur statut='prevu', donc un événement annulé ne sera pas trouvé
    mocks.select.mockReturnValue(construireChaine([]));

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({
      error: "Événement introuvable ou non disponible à la vente",
    });
  });

  it("retourne 409 si l'événement est complet (capacité atteinte)", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase({ capacite: 2 })]))
      .mockReturnValueOnce(
        construireChaine([{ valeur: 2 }]), // 2 billets confirmés = capacité atteinte
      );

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(409);
    expect(await reponse.json()).toEqual({
      error: "Événement complet — liste d'attente uniquement",
    });
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("retourne 503 si Stripe n'est pas configuré", async () => {
    mocks.stripeConfigure.mockReturnValue(false);
    mocks.select.mockReturnValue(construireChaine([evenementEnBase()]));

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(503);
    const corpsReponse = (await reponse.json()) as { error: string };
    expect(corpsReponse.error).toContain("STRIPE_SECRET_KEY");
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("chemin nominal : crée la session Stripe et retourne l'URL", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([{ valeur: 0 }])); // 0 billets confirmés

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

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
        type: "billet",
        evenementId: EVENEMENT_ID,
        prix: "2550", // 25.50 € en centimes
        contactId: CONTACT_ID,
        source: "vitrine",
      }),
    );
    expect(appelStripe.success_url).toContain("paiement=en_cours");
    expect(appelStripe.cancel_url).toContain("paiement=annule");
  });

  it("prix converti correctement en centimes (arrondi)", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([{ valeur: 0 }]));

    await POST(creerRequest({ ...CORPS_VALIDE, prix: 19.99 }), PARAMS);

    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as {
      metadata?: Record<string, string>;
    };
    expect(appelStripe.metadata?.prix).toBe("1999"); // 19.99 € = 1999 centimes
  });

  it("contactId optionnel : absent = chaîne vide dans metadata", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([{ valeur: 0 }]));

    await POST(creerRequest({ prix: 20, source: "billetterie" }), PARAMS);

    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as {
      metadata?: Record<string, string>;
    };
    expect(appelStripe.metadata?.contactId).toBe("");
    expect(appelStripe.metadata?.source).toBe("billetterie");
  });

  it("erreur Stripe : propage l'erreur (500) sans créer de billet", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([{ valeur: 0 }]));
    mocks.creerSessionStripe.mockRejectedValue(new Error("Stripe down"));

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(500);
    expect(await reponse.json()).toEqual({
      error: "Impossible de créer la session de paiement",
    });
  });
});