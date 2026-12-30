import { type NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Stubs d'environnement : aucun secret ni connexion Postgres requis -------
vi.stubEnv(
  "DATABASE_URL",
  "postgres://midaserp:changeme@localhost:5432/midaserp",
);
vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");

// --- Mocks : pas de base, pas de session reelle ------------------------------
// La route n'utilise QUE verifierDroit (route.ts:15) et obtenirSession
// (route.ts:22) depuis @/lib/autorisation : les deux exports doivent donc
// etre declares dans le mock. Pattern identique aux tests voisins qui passent
// (commandes/[id]/lignes/route.test.ts, commandes/[id]/route.test.ts) :
// un mock partiel ne declarant que verifierDroit fait echouer chaque appel
// a obtenirSession ("No obtenirSession export is defined on the mock").
const mocks = vi.hoisted(() => ({
  verifierDroit: vi.fn(),
  obtenirSession: vi.fn(),
  select: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/autorisation", () => ({
  verifierDroit: mocks.verifierDroit,
  obtenirSession: mocks.obtenirSession,
}));
vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
    update: mocks.update,
  },
}));

import { POST } from "./route";

// --- Helpers -----------------------------------------------------------------
const COMMANDE_ID = "22222222-2222-2222-2222-222222222222";
const CLIENT_ID = "11111111-1111-1111-1111-111111111111";
const AUTRE_CLIENT_ID = "99999999-9999-4999-8999-999999999999";

// Corps conforme a commandeModuleSchema (sous-domaine + panier requis).
const CORPS_VALIDE = {
  sousDomaine: "moncollectif",
  moduleIds: ["33333333-3333-4333-8333-333333333333"],
};

type MethodesChaine<T> = {
  from: () => Chaine<T>;
  where: () => Chaine<T>;
  limit: () => Chaine<T>;
  returning: () => Chaine<T>;
  set: () => Chaine<T>;
};
type Chaine<T> = Promise<T> & MethodesChaine<T>;

function construireChaine<T>(donnees: T): Chaine<T> {
  const chaine = Promise.resolve(donnees) as Chaine<T>;
  chaine.from = vi.fn(() => chaine);
  chaine.where = vi.fn(() => chaine);
  chaine.limit = vi.fn(() => chaine);
  chaine.returning = vi.fn(() => chaine);
  chaine.set = vi.fn(() => chaine);
  return chaine;
}

function creerRequest(corps?: unknown): NextRequest {
  return {
    json: vi.fn(async () => corps),
    cookies: { get: vi.fn(() => ({ value: undefined })) },
  } as unknown as NextRequest;
}

const PARAMS = { params: Promise.resolve({ id: COMMANDE_ID }) };

type CommandePartielle = {
  id: string;
  clientId: string;
  statut: string;
  montantTotalCentimes: number;
  payeeLe: Date | null;
};

function commandeEnAttente(overrides: Partial<CommandePartielle> = {}) {
  return {
    id: COMMANDE_ID,
    clientId: CLIENT_ID,
    statut: "en_attente",
    montantTotalCentimes: 5000,
    payeeLe: null,
    ...overrides,
  } satisfies CommandePartielle;
}

// Session complete telle que retournee par obtenirSession (src/lib/auth.ts).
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

// --- Tests -------------------------------------------------------------------
describe("POST /api/store/commandes/[id]/paiement", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    // Par defaut : droit "commandes:ecriture" accorde + session du proprietaire
    // de la commande (CLIENT_ID = clients.id, meme espace d'identifiants que
    // commandesModules.clientId). Les cas sans droit / sans session sont
    // traites dans les tests dedies.
    mocks.verifierDroit.mockReturnValue(null);
    mocks.obtenirSession.mockReturnValue(
      creerSession(CLIENT_ID, "gestionnaire"),
    );
  });

  it("retourne 403 sans droit d'ecriture (IDOR / RBAC)", async () => {
    // verifierDroit deny-by-default : un role sans "commandes:ecriture"
    // (mc, artiste, pilotage...) recoit le refus tel quel.
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({ error: "Non autorise" });
    expect(mocks.verifierDroit).toHaveBeenCalledWith(
      expect.anything(),
      "commandes",
      "ecriture",
    );
    // Refus avant toute lecture de session et toute requete base.
    expect(mocks.obtenirSession).not.toHaveBeenCalled();
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("renvoie le refus 401 de verifierDroit sans lire la session ni la base", async () => {
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifie" });
    expect(mocks.obtenirSession).not.toHaveBeenCalled();
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("retourne 401 si aucune session n'est presente (obtenirSession null)", async () => {
    mocks.obtenirSession.mockReturnValue(null);

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifié" });
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("JSON malforme : request.json() non garde se propage (constat d'audit)", async () => {
    // Constat connu (audit Info-3) : la route lit `await request.json()` sans
    // try/catch (route.ts:27), une SyntaxError se propage donc au lieu de
    // produire un 400. Ce test fige l'etat actuel : si la route ajoute la
    // garde try/catch recommandee par les audits, le passer en attendu 400.
    const requestMalforme = {
      json: vi.fn(async () => {
        throw new SyntaxError("Unexpected end of JSON input");
      }),
      cookies: { get: vi.fn(() => ({ value: undefined })) },
    } as unknown as NextRequest;

    await expect(POST(requestMalforme, PARAMS)).rejects.toThrow(SyntaxError);
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("retourne 400 si le corps ne respecte pas commandeModuleSchema", async () => {
    // JSON valide mais invalide pour le schema : sous-domaine vide et panier
    // vide. Aucune requete base n'est emise avant la validation.
    const reponse = await POST(
      creerRequest({ sousDomaine: "", moduleIds: [] }),
      PARAMS,
    );

    expect(reponse.status).toBe(400);
    const corpsReponse = (await reponse.json()) as { error: string };
    expect(corpsReponse.error).toContain("Sous-domaine requis");
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("retourne 404 si la commande n'existe pas", async () => {
    mocks.select.mockReturnValue(construireChaine([]));

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Commande introuvable" });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("IDOR : refuse une commande qui appartient a un autre client (403)", async () => {
    mocks.select.mockReturnValue(
      construireChaine([commandeEnAttente({ clientId: AUTRE_CLIENT_ID })]),
    );

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({
      error: "Cette commande n'appartient pas à votre compte",
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("IDOR : refuse une commande deja payee avec 409 (pas de retraitement)", async () => {
    mocks.select.mockReturnValue(
      construireChaine([
        commandeEnAttente({
          statut: "payee",
          payeeLe: new Date("2026-12-01T00:00:00Z"),
        }),
      ]),
    );

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(409);
    expect(await reponse.json()).toEqual({ error: "Commande déjà payée" });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("chemin nominal (session gestionnaire) : commande marquee payee, reponse 200", async () => {
    mocks.select.mockReturnValue(construireChaine([commandeEnAttente()]));
    const miseAJour = {
      id: COMMANDE_ID,
      statut: "payee",
      payeeLe: new Date(),
      montantTotalCentimes: 5000,
    };
    mocks.update.mockReturnValue(construireChaine([miseAJour]));

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(200);
    const corpsReponse = (await reponse.json()) as {
      id: string;
      statut: string;
      montantTotalCentimes: number;
    };
    expect(corpsReponse.id).toBe(COMMANDE_ID);
    expect(corpsReponse.statut).toBe("payee");
    expect(corpsReponse.montantTotalCentimes).toBe(5000);
  });

  it("chemin nominal (session administrateur) : un seul UPDATE statut + payeeLe", async () => {
    mocks.obtenirSession.mockReturnValue(
      creerSession(CLIENT_ID, "administrateur"),
    );
    mocks.select.mockReturnValue(construireChaine([commandeEnAttente()]));
    mocks.update.mockReturnValue(
      construireChaine([
        {
          id: COMMANDE_ID,
          statut: "payee",
          payeeLe: new Date(),
          montantTotalCentimes: 5000,
        },
      ]),
    );

    const reponse = await POST(creerRequest(CORPS_VALIDE), PARAMS);

    expect(reponse.status).toBe(200);
    expect(mocks.select).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledTimes(1);
    const argumentSet = (
      mocks.update.mock.results[0]?.value?.set as ReturnType<typeof vi.fn>
    )?.mock?.calls?.[0]?.[0] as Record<string, unknown> | undefined;
    expect(argumentSet?.statut).toBe("payee");
    expect(argumentSet?.payeeLe).toBeInstanceOf(Date);
  });
});
