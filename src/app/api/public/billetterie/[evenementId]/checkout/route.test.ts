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
  transaction: vi.fn(),
  obtenirStripe: vi.fn(),
  stripeConfigure: vi.fn(),
  creerSessionStripe: vi.fn(),
}));

vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
    transaction: mocks.transaction,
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
const CONTACT_ID = "22222222-2222-4222-8222-222222222222"; // version 4, variant RFC4122
const TARIF_ID = "33333333-3333-4333-8333-333333333333"; // version 4, variant RFC4122
const URL_SESSION_STRIPE = "https://checkout.stripe.com/pay/cs_test_billet_123";

// Typage pour les chaînes Drizzle mockées (comme dans les tests store)
type MethodesChaine<T> = {
  from: () => Chaine<T>;
  where: () => Chaine<T>;
  limit: () => Chaine<T>;
  groupBy: () => Chaine<T>;
};
type Chaine<T> = Promise<T> & MethodesChaine<T>;

function construireChaine<T>(donnees: T): Chaine<T> {
  const chaine = Promise.resolve(donnees) as Chaine<T>;
  chaine.from = vi.fn(() => chaine);
  chaine.where = vi.fn(() => chaine);
  chaine.limit = vi.fn(() => chaine);
  chaine.groupBy = vi.fn(() => chaine);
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

function tarifEnBase(overrides: Record<string, unknown> = {}) {
  return {
    id: TARIF_ID,
    libelle: "Plein tarif",
    prix: "2500", // 25,00 € en centimes (numeric en DB)
    quota: null,
    actif: true,
    ...overrides,
  };
}

const CORPS_VALIDE = {
  prix: 25.5,
  contactId: CONTACT_ID,
  source: "vitrine",
};

const PARAMS = { params: Promise.resolve({ evenementId: EVENEMENT_ID }) };

/**
 * Configure le mock transaction pour le check capacité atomique.
 * `capacite` = jauge de l'événement (null = pas de jauge), `confirmes` = nb billets confirmés.
 */
function mockTransactionCapacite(capacite: number | null, confirmes: number) {
  mocks.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => {
    const tx = {
      execute: vi.fn(async () => [{ capacite }]),
      select: vi.fn(() => construireChaine([{ valeur: confirmes }])),
    };
    return fn(tx);
  });
}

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

  it("retourne 400 si le corps ne respecte pas le schéma (prix manquant, aucun tarif)", async () => {
    // Sans prix et sans tarifId : en legacy (pas de tarifs en base) le resolver refusera.
    // On doit quand même atteindre la résolution => l'événement doit exister, pas de tarifs.
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()])) // événement
      .mockReturnValueOnce(construireChaine([])); // tarifs actifs = aucun

    const reponse = await POST(creerRequest({ contactId: CONTACT_ID }), PARAMS);

    expect(reponse.status).toBe(400);
    const corpsReponse = (await reponse.json()) as { error: string };
    expect(corpsReponse.error.toLowerCase()).toContain("prix");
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
      .mockReturnValueOnce(construireChaine([evenementEnBase({ capacite: 2 })])) // événement
      .mockReturnValueOnce(construireChaine([])); // tarifs actifs = aucun (legacy)
    mockTransactionCapacite(2, 2); // 2 confirmés = capacité atteinte

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(409);
    expect(await reponse.json()).toEqual({
      error: "Événement complet — liste d'attente uniquement",
    });
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("retourne 503 si Stripe n'est pas configuré", async () => {
    mocks.stripeConfigure.mockReturnValue(false);
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()])) // événement
      .mockReturnValueOnce(construireChaine([])); // tarifs actifs
    mockTransactionCapacite(100, 0);

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(503);
    const corpsReponse = (await reponse.json()) as { error: string };
    expect(corpsReponse.error).toContain("STRIPE_SECRET_KEY");
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("chemin nominal legacy : crée la session Stripe et retourne l'URL (body {prix,source} inchangé)", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()])) // événement
      .mockReturnValueOnce(construireChaine([])); // aucun tarif actif => legacy
    mockTransactionCapacite(100, 0);

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({ url: URL_SESSION_STRIPE });

    // Vérification des métadonnées passées à Stripe
    expect(mocks.creerSessionStripe).toHaveBeenCalledTimes(1);
    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as Record<string, unknown>;
    expect(appelStripe.mode).toBe("payment");
    expect(appelStripe.metadata).toEqual(
      expect.objectContaining({
        type: "billet",
        evenementId: EVENEMENT_ID,
        prix: "2550", // 25.50 € en centimes (total)
        contactId: CONTACT_ID,
        source: "vitrine",
        quantite: "1",
      }),
    );
    expect(appelStripe.success_url).toContain("paiement=en_cours");
    expect(appelStripe.cancel_url).toContain("paiement=annule");
  });

  it("prix converti correctement en centimes (arrondi)", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([]));
    mockTransactionCapacite(100, 0);

    await POST(creerRequest({ ...CORPS_VALIDE, prix: 19.99 }), PARAMS);

    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as {
      metadata?: Record<string, string>;
      line_items?: Array<{ price_data?: { unit_amount?: number }; quantity?: number }>;
    };
    expect(appelStripe.metadata?.prix).toBe("1999"); // 19.99 € = 1999 centimes
    expect(appelStripe.line_items?.[0]?.price_data?.unit_amount).toBe(1999);
    expect(appelStripe.line_items?.[0]?.quantity).toBe(1);
  });

  it("contactId optionnel : absent = chaîne vide dans metadata", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([]));
    mockTransactionCapacite(100, 0);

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
      .mockReturnValueOnce(construireChaine([]));
    mockTransactionCapacite(100, 0);
    mocks.creerSessionStripe.mockRejectedValue(new Error("Stripe down"));

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(500);
    expect(await reponse.json()).toEqual({
      error: "Impossible de créer la session de paiement",
    });
  });

  // --- v2 : grille tarifaire ------------------------------------------------

  it("v2 tarif : prix imposé par le tarif (prix client ignoré) + metadata tarifId", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()])) // événement
      .mockReturnValueOnce(construireChaine([tarifEnBase({ prix: "2500" })])) // tarifs actifs
      .mockReturnValueOnce(construireChaine([{ tarifId: TARIF_ID, valeur: 0 }])); // ventes par tarif
    mockTransactionCapacite(100, 0);

    const reponse = await POST(
      creerRequest({ tarifId: TARIF_ID, quantite: 1, prix: 0.01, source: "vitrine" }),
      PARAMS,
    );

    expect(reponse.status).toBe(200);
    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as {
      metadata?: Record<string, string>;
      line_items?: Array<{ price_data?: { unit_amount?: number }; quantity?: number }>;
    };
    // Prix imposé = 2500 centimes (tarif), PAS 1 centime (prix client)
    expect(appelStripe.line_items?.[0]?.price_data?.unit_amount).toBe(2500);
    expect(appelStripe.metadata?.prix).toBe("2500");
    expect(appelStripe.metadata?.tarifId).toBe(TARIF_ID);
  });

  it("v2 tarif : tarifId manquant alors que des tarifs existent => 400 (pas de contournement)", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([tarifEnBase()])) // tarifs actifs présents
      .mockReturnValueOnce(construireChaine([])); // ventes

    const reponse = await POST(creerRequest({ prix: 0.01, source: "vitrine" }), PARAMS);

    expect(reponse.status).toBe(400);
    const corpsReponse = (await reponse.json()) as { error: string };
    expect(corpsReponse.error.toLowerCase()).toContain("tarif");
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("v2 tarif : tarif introuvable => 400", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([tarifEnBase()]))
      .mockReturnValueOnce(construireChaine([]));

    const reponse = await POST(
      creerRequest({ tarifId: "44444444-4444-4444-8444-444444444444", quantite: 1 }),
      PARAMS,
    );

    expect(reponse.status).toBe(400);
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("v2 tarif : quota épuisé => 400", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([tarifEnBase({ quota: 5 })]))
      .mockReturnValueOnce(construireChaine([{ tarifId: TARIF_ID, valeur: 5 }])); // déjà 5 vendus

    const reponse = await POST(
      creerRequest({ tarifId: TARIF_ID, quantite: 1, source: "vitrine" }),
      PARAMS,
    );

    expect(reponse.status).toBe(400);
    const corpsReponse = (await reponse.json()) as { error: string };
    expect(corpsReponse.error).toContain("épuisé");
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("v2 quantité : prix total = unit_amount * quantite, metadata.prix = total", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([tarifEnBase({ prix: "1500" })]))
      .mockReturnValueOnce(construireChaine([{ tarifId: TARIF_ID, valeur: 0 }]));
    mockTransactionCapacite(100, 0);

    const reponse = await POST(
      creerRequest({ tarifId: TARIF_ID, quantite: 3, source: "vitrine" }),
      PARAMS,
    );

    expect(reponse.status).toBe(200);
    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as {
      metadata?: Record<string, string>;
      line_items?: Array<{ price_data?: { unit_amount?: number }; quantity?: number }>;
    };
    expect(appelStripe.line_items?.[0]?.price_data?.unit_amount).toBe(1500);
    expect(appelStripe.line_items?.[0]?.quantity).toBe(3);
    expect(appelStripe.metadata?.prix).toBe("4500"); // total
    expect(appelStripe.metadata?.quantite).toBe("3");
  });

  it("v2 quantité : refus si capacité insuffisante pour la quantité", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase({ capacite: 10 })]))
      .mockReturnValueOnce(construireChaine([])); // legacy
    mockTransactionCapacite(10, 9); // 9 confirmés, capacité 10 => 1 place, on en demande 2

    const reponse = await POST(
      creerRequest({ prix: 10, quantite: 2, source: "vitrine" }),
      PARAMS,
    );

    expect(reponse.status).toBe(409);
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("v2 backward-compat : body legacy {prix, source} sans tarifId ni quantite fonctionne", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([])); // pas de tarifs
    mockTransactionCapacite(100, 0);

    const reponse = await POST(creerRequest({ prix: 12, source: "vitrine" }), PARAMS);

    expect(reponse.status).toBe(200);
    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as {
      metadata?: Record<string, string>;
      line_items?: Array<{ price_data?: { unit_amount?: number }; quantity?: number }>;
    };
    expect(appelStripe.line_items?.[0]?.price_data?.unit_amount).toBe(1200);
    expect(appelStripe.line_items?.[0]?.quantity).toBe(1);
    expect(appelStripe.metadata?.prix).toBe("1200");
  });

  it("v3 code promo : -20% sur tarif 25 EUR x2 => total 4000c, metadata prix final + codePromo (Q2)", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()])) // evenement
      .mockReturnValueOnce(construireChaine([tarifEnBase({ prix: "2500" })])) // tarifs actifs
      .mockReturnValueOnce(construireChaine([{ tarifId: TARIF_ID, valeur: 0 }])) // ventes par tarif
      .mockReturnValueOnce(construireChaine([{ // code promo
        type: "pourcentage",
        valeur: "20",
        evenementId: null,
        dateExpiration: null,
        maxUtilisations: null,
        utilisations: 0,
        actif: true,
      }]));
    mockTransactionCapacite(100, 0);

    const reponse = await POST(
      creerRequest({ tarifId: TARIF_ID, quantite: 2, codePromo: "promo20", source: "vitrine" }),
      PARAMS,
    );

    expect(reponse.status).toBe(200);
    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as {
      metadata?: Record<string, string>;
      line_items?: Array<{ price_data?: { unit_amount?: number }; quantity?: number }>;
    };
    // Total remisé = 2500*2 * 0.8 = 4000 centimes. Facturé en 1 ligne (total exact).
    expect(appelStripe.metadata?.prix).toBe("4000");
    expect(appelStripe.metadata?.prixRemise).toBe("4000");
    expect(appelStripe.metadata?.codePromo).toBe("PROMO20");
    expect(appelStripe.metadata?.quantite).toBe("2");
    expect(appelStripe.metadata?.tarifId).toBe(TARIF_ID);
    // amount cohérent : unit_amount * quantity == metadata.prix
    const totalStripe = (appelStripe.line_items?.[0]?.price_data?.unit_amount ?? 0) * (appelStripe.line_items?.[0]?.quantity ?? 0);
    expect(totalStripe).toBe(4000);
  });

  it("v3 code promo invalide => 400 explicite, pas de session Stripe", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([tarifEnBase({ prix: "2500" })]))
      .mockReturnValueOnce(construireChaine([{ tarifId: TARIF_ID, valeur: 0 }]))
      .mockReturnValueOnce(construireChaine([])); // code inconnu

    const reponse = await POST(
      creerRequest({ tarifId: TARIF_ID, quantite: 1, codePromo: "INCONNU" }),
      PARAMS,
    );

    expect(reponse.status).toBe(400);
    const corps = (await reponse.json()) as { error: string };
    expect(corps.error.toLowerCase()).toContain("code promo");
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("v3 sans codePromo : backward-compat T2-a intacte (metadata codePromo vide)", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([evenementEnBase()]))
      .mockReturnValueOnce(construireChaine([tarifEnBase({ prix: "2500" })]))
      .mockReturnValueOnce(construireChaine([{ tarifId: TARIF_ID, valeur: 0 }]));
    mockTransactionCapacite(100, 0);

    const reponse = await POST(
      creerRequest({ tarifId: TARIF_ID, quantite: 1, source: "vitrine" }),
      PARAMS,
    );

    expect(reponse.status).toBe(200);
    const appelStripe = mocks.creerSessionStripe.mock.calls[0][0] as {
      metadata?: Record<string, string>;
      line_items?: Array<{ price_data?: { unit_amount?: number }; quantity?: number }>;
    };
    expect(appelStripe.metadata?.prix).toBe("2500");
    expect(appelStripe.metadata?.codePromo).toBe("");
    expect(appelStripe.line_items?.[0]?.price_data?.unit_amount).toBe(2500);
    expect(appelStripe.line_items?.[0]?.quantity).toBe(1);
  });
});
