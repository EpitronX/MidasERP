import { type NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Stubs d'environnement : aucun secret ni connexion Postgres requis -------
// (les modules @/db, @/lib/autorisation et @/lib/stripe sont mockes ci-dessous).
vi.stubEnv(
  "DATABASE_URL",
  "postgres://midaserp:changeme@localhost:5432/midaserp",
);
vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");

// --- Mocks : pas de base de donnees, pas de Stripe reel, pas de session reelle
// vi.hoisted permet de creer les mocks avant que vi.mock ne soit remonte en
// haut du fichier par Vitest (sinon ReferenceError en zone morte temporelle).
const mocks = vi.hoisted(() => ({
  verifierDroit: vi.fn(),
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(),
  stripeConfigure: vi.fn(),
  obtenirStripe: vi.fn(),
  creerSessionStripe: vi.fn(),
}));

vi.mock("@/lib/autorisation", () => ({ verifierDroit: mocks.verifierDroit }));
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

import { commandesModules, lignesCommandeModules } from "@/db/schema";
import { POST } from "./route";

// --- Helpers -----------------------------------------------------------------
const CLIENT_ID = "11111111-1111-1111-1111-111111111111";
const COMMANDE_ID = "22222222-2222-2222-2222-222222222222";
const MODULE_ID = "a1b2c3d4-e5f6-4123-8abc-def012345678";
const SOUS_DOMAINE = "moncollectif";
const URL_SESSION_STRIPE = "https://checkout.stripe.com/pay/cs_test_abc123";

// Rend un objet chaineable (from / where / limit / ...) resoudant aux
// donnees passees en argument, sans ouvrir de connexion Postgres.
// L'objet est une Promise puis enrichie des methodes de chenage Drizzle,
// ce qui le rend awaitable sans propriete `then` litterale.
type MethodesChaine<T> = {
  from: () => Chaine<T>;
  where: () => Chaine<T>;
  limit: () => Chaine<T>;
  returning: () => Chaine<T>;
  set: () => Chaine<T>;
  values: () => Chaine<T>;
};
type Chaine<T> = Promise<T> & MethodesChaine<T>;

function construireChaine<T>(donnees: T): Chaine<T> {
  const chaine = Promise.resolve(donnees) as Chaine<T>;
  chaine.from = vi.fn(() => chaine);
  chaine.where = vi.fn(() => chaine);
  chaine.limit = vi.fn(() => chaine);
  chaine.returning = vi.fn(() => chaine);
  chaine.set = vi.fn(() => chaine);
  chaine.values = vi.fn(() => chaine);
  return chaine;
}

// Corps valide de commandeModuleSchema : sous-domaine + liste de modules.
function creerRequest(corps?: unknown): NextRequest {
  return {
    json: vi.fn(async () => corps ?? {}),
    headers: { get: vi.fn(() => `${SOUS_DOMAINE}.midaserp.com`) },
    cookies: { get: vi.fn(() => ({ value: undefined })) },
  } as unknown as NextRequest;
}

// Stripe "configure" + session Checkout factice renvoyant une URL de paiement.
function preparerStripe() {
  mocks.stripeConfigure.mockReturnValue(true);
  mocks.obtenirStripe.mockReturnValue({
    checkout: { sessions: { create: mocks.creerSessionStripe } },
  });
  mocks.creerSessionStripe.mockResolvedValue({
    id: "cs_test_abc123",
    url: URL_SESSION_STRIPE,
  });
}

type ModuleEnBase = {
  id: string;
  nom: string;
  statut: string;
  prixMensuelCentimes: number | null;
};

// Ligne de module telle que renvoyee par le select du panier.
function moduleEnBase(overrides: Partial<ModuleEnBase> = {}): ModuleEnBase {
  return {
    id: MODULE_ID,
    nom: "Module demo",
    statut: "approuve",
    prixMensuelCentimes: 5000,
    ...overrides,
  };
}

const CORPS_VALIDE = {
  sousDomaine: SOUS_DOMAINE,
  moduleIds: [MODULE_ID],
};

beforeEach(() => {
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
  vi.resetAllMocks();
  // Par defaut, l'autorisation est accordee (role console store).
  mocks.verifierDroit.mockReturnValue(null);
  // Transaction : la meme insertion (db.insert) sert la commande et ses
  // lignes, comme dans la route reelle.
  mocks.transaction.mockImplementation(
    async (
      fonction: (tx: { insert: typeof mocks.insert }) => Promise<unknown>,
    ) => fonction({ insert: mocks.insert }),
  );
  mocks.insert.mockReturnValue(construireChaine([{ id: COMMANDE_ID }]));
  mocks.update.mockReturnValue(construireChaine([]));
  preparerStripe();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/store/panier/commander", () => {
  it("retourne le refus RBAC tel quel, sans insert ni appel Stripe", async () => {
    // MATRICE deny-by-default : un role sans "commandes:ecriture" recoit
    // l'objet refus tel quel, avant toute lecture ou paiement (P1-C10).
    const refus = NextResponse.json({ error: "Non autorise" }, { status: 403 });
    mocks.verifierDroit.mockReturnValue(refus);

    const reponse = await POST(creerRequest(CORPS_VALIDE));

    expect(reponse).toBe(refus);
    expect(mocks.verifierDroit).toHaveBeenCalledWith(
      expect.anything(),
      "commandes",
      "ecriture",
    );
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.stripeConfigure).not.toHaveBeenCalled();
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("retourne 409 pour un module suspendu, sans insert ni session Stripe", async () => {
    // 1er select : deploiements (sous-domaine -> clientId)
    // 2e select : modules (panier), dont un module suspendu
    mocks.select
      .mockReturnValueOnce(construireChaine([{ clientId: CLIENT_ID }]))
      .mockReturnValueOnce(
        construireChaine([moduleEnBase({ statut: "suspendu" })]),
      );

    const reponse = await POST(creerRequest(CORPS_VALIDE));

    expect(reponse.status).toBe(409);
    expect(await reponse.json()).toEqual({
      error: "Un ou plusieurs modules du panier ne sont plus disponibles.",
    });
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("retourne 409 pour un module approuve mais gratuit (prix null)", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([{ clientId: CLIENT_ID }]))
      .mockReturnValueOnce(
        construireChaine([moduleEnBase({ prixMensuelCentimes: null })]),
      );

    const reponse = await POST(creerRequest(CORPS_VALIDE));

    expect(reponse.status).toBe(409);
    expect(await reponse.json()).toEqual({
      error: "Un ou plusieurs modules du panier ne sont plus disponibles.",
    });
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.creerSessionStripe).not.toHaveBeenCalled();
  });

  it("retourne 200 avec { url } et insere commande + lignes si vendable", async () => {
    mocks.select
      .mockReturnValueOnce(construireChaine([{ clientId: CLIENT_ID }]))
      .mockReturnValueOnce(construireChaine([moduleEnBase()]));

    const reponse = await POST(creerRequest(CORPS_VALIDE));

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({ url: URL_SESSION_STRIPE });
    // Double controle : commandes_modules puis lignes_commande_modules.
    expect(mocks.verifierDroit).toHaveBeenCalledTimes(2);
    expect(mocks.insert).toHaveBeenCalledTimes(2);
    expect(mocks.insert.mock.calls.map((appel) => appel[0])).toEqual([
      commandesModules,
      lignesCommandeModules,
    ]);
    expect(mocks.creerSessionStripe).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledTimes(1);
  });
});
