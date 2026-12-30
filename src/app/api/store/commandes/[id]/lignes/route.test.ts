import { type NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Stubs d'environnement : aucun secret ni connexion Postgres requis -------
vi.stubEnv(
  "DATABASE_URL",
  "postgres://midaserp:changeme@localhost:5432/midaserp",
);
vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");

// --- Mocks : pas de base de donnees, pas de verification de session reelle ---
const mocks = vi.hoisted(() => ({
  verifierDroit: vi.fn(),
  obtenirSession: vi.fn(),
  select: vi.fn(),
}));

vi.mock("@/lib/autorisation", () => ({
  verifierDroit: mocks.verifierDroit,
  obtenirSession: mocks.obtenirSession,
}));
vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
  },
}));

import { GET } from "./route";

// --- Helpers -----------------------------------------------------------------
const COMMANDE_ID = "22222222-2222-2222-2222-222222222222";
const CLIENT_ID = "11111111-1111-1111-1111-111111111111";

// Rend un objet chaineable (from / where / limit / ...) resoudant aux
// donnees passees en argument, sans ouvrir de connexion Postgres.
type MethodesChaine<T> = {
  from: () => Chaine<T>;
  where: () => Chaine<T>;
  orderBy: () => Chaine<T>;
  limit: () => Chaine<T>;
  returning: () => Chaine<T>;
};
type Chaine<T> = Promise<T> & MethodesChaine<T>;

function construireChaine<T>(donnees: T): Chaine<T> {
  const chaine = Promise.resolve(donnees) as Chaine<T>;
  chaine.from = vi.fn(() => chaine);
  chaine.where = vi.fn(() => chaine);
  chaine.orderBy = vi.fn(() => chaine);
  chaine.limit = vi.fn(() => chaine);
  chaine.returning = vi.fn(() => chaine);
  return chaine;
}

function creerRequest(): NextRequest {
  return {
    cookies: { get: vi.fn(() => ({ value: undefined })) },
  } as unknown as NextRequest;
}

// Session complete telle que retournee par obtenirSession.
type Session = {
  userId: string;
  role: string;
  iat: number;
  exp: number;
};

function creerSession(userId: string, role: string): Session {
  return {
    userId,
    role,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24, // 24h
  };
}

// --- Tests -----------------------------------------------------------------
describe("GET /api/store/commandes/[id]/lignes", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("retourne 401 sans session", async () => {
    // verifierDroit renvoie deja 401 quand obtenirSession ne trouve pas de
    // cookie session valide (matrice deny-by-default).
    mocks.obtenirSession.mockReturnValue(null);
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non authentifié" }, { status: 401 }),
    );

    const reponse = await GET(creerRequest(), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifié" });
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 403 avec session mais sans droit de lecture", async () => {
    // Role "artiste" : aucun droit table-wide sur "commandes" dans la MATRICE.
    mocks.obtenirSession.mockReturnValue(creerSession(CLIENT_ID, "artiste"));
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non autorisé" }, { status: 403 }),
    );

    const reponse = await GET(creerRequest(), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 200 avec les lignes quand la commande appartient au client", async () => {
    const sessionValide = creerSession(CLIENT_ID, "gestionnaire");
    mocks.obtenirSession.mockReturnValue(sessionValide);
    mocks.verifierDroit.mockReturnValue(null); // droit "lecture" valide

    // 1er select : verification existence + propriete (id + clientId).
    // 2eme select : lignes rattachees a la commande.
    const lignes = [
      {
        id: "33333333-3333-3333-3333-333333333331",
        commandeId: COMMANDE_ID,
        moduleId: "44444444-4444-4444-4444-444444444441",
        prixUnitaireCentimes: 1000,
      },
      {
        id: "33333333-3333-3333-3333-333333333332",
        commandeId: COMMANDE_ID,
        moduleId: "44444444-4444-4444-4444-444444444442",
        prixUnitaireCentimes: 2500,
      },
    ];
    mocks.select
      .mockReturnValueOnce(construireChaine([{ id: COMMANDE_ID }]))
      .mockReturnValueOnce(construireChaine(lignes));

    const reponse = await GET(creerRequest(), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({ lignes });
    expect(mocks.select).toHaveBeenCalledTimes(2);
  });

  it("retourne 404 quand la commande est introuvable", async () => {
    mocks.obtenirSession.mockReturnValue(
      creerSession(CLIENT_ID, "gestionnaire"),
    );
    mocks.verifierDroit.mockReturnValue(null);

    // La requete (id + clientId) ne renvoie aucune ligne.
    mocks.select.mockReturnValue(construireChaine([]));

    const reponse = await GET(creerRequest(), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Commande introuvable" });
    // Pas de requete sur les lignes quand la commande n'existe pas.
    expect(mocks.select).toHaveBeenCalledTimes(1);
  });

  it("retourne 404 quand la commande appartient a un autre client", async () => {
    // Le where eq(commandesModules.clientId, session.userId) exclut les
    // commandes d'un autre client : la requete ne renvoie aucune ligne et la
    // reponse 404 ne distingue pas "absente" de "appartient a un tiers"
    // (pas de fuite d'information).
    mocks.obtenirSession.mockReturnValue(
      creerSession(CLIENT_ID, "gestionnaire"),
    );
    mocks.verifierDroit.mockReturnValue(null);

    mocks.select.mockReturnValue(construireChaine([]));

    const reponse = await GET(creerRequest(), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Commande introuvable" });
    expect(mocks.select).toHaveBeenCalledTimes(1);
  });
});
