import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { type NextRequest, NextResponse } from "next/server";

// --- Stubs d'environnement : aucun secret ni connexion Postgres requis -------
// (les modules @/db et @/lib/autorisation sont mockees ci-dessous).
vi.stubEnv("DATABASE_URL", "postgres://midaserp:changeme@localhost:5432/midaserp");
vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");

// --- Mocks : pas de base de donnees, pas de verification de session reelle ---
// vi.hoisted permet de creer les mocks avant que vi.mock ne soit remonte en
// haut du fichier par Vitest (sinon ReferenceError en zone morte temporelle).
const mocks = vi.hoisted(() => ({
  verifierDroit: vi.fn(),
  select: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(async (fonction: unknown) => fonction),
  supprimerAvecAudit: vi.fn(),
}));

vi.mock("@/lib/autorisation", () => ({ verifierDroit: mocks.verifierDroit }));
vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
    update: mocks.update,
    transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/ecriture-auditee", () => ({ supprimerAvecAudit: mocks.supprimerAvecAudit }));

import { GET, PATCH, DELETE } from "./route";

// --- Helpers -----------------------------------------------------------------
const CLIENT_ID = "11111111-1111-1111-1111-111111111111";
const COMMANDE_ID = "22222222-2222-2222-2222-222222222222";

// Rend un objet chaineable (from / where / orderBy / ...) resoudant aux
// donnees passees en argument, sans ouvrir de connexion Postgres.
// L'objet est une Promise puis enrichie des methodes de chenage Drizzle,
// ce qui le rend awaitable sans propriete `then` littérale (interdite par
// biome lint/suspicious/noThenProperty).
type MethodesChaine<T> = {
  from: () => Chaine<T>;
  where: () => Chaine<T>;
  orderBy: () => Chaine<T>;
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
  chaine.orderBy = vi.fn(() => chaine);
  chaine.limit = vi.fn(() => chaine);
  chaine.returning = vi.fn(() => chaine);
  chaine.set = vi.fn(() => chaine);
  chaine.values = vi.fn(() => chaine);
  return chaine;
}

function creerRequest(clientId?: string, corps?: unknown): NextRequest {
  return {
    nextUrl: {
      searchParams: new URLSearchParams(clientId ? `clientId=${clientId}` : ""),
    } as unknown as URL,
    cookies: { get: vi.fn(() => ({ value: undefined })) },
    json: vi.fn(async () => corps ?? {}),
  } as unknown as NextRequest;
}

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgres://midaserp:changeme@localhost:5432/midaserp");
  vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
  vi.resetAllMocks();
  // Par defaut, la session est autorisee (gestionnaire : lecture + ecriture)
  mocks.verifierDroit.mockReturnValue(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/store/commandes/[id]", () => {
  it("retourne 401 sans session", async () => {
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await GET(creerRequest(CLIENT_ID), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifie" });
  });

  it("retourne 200 avec la commande et ses lignes quand elle est trouvee", async () => {
    mocks.verifierDroit.mockReturnValue(null);
    const commande = {
      id: COMMANDE_ID,
      clientId: CLIENT_ID,
      statut: "en_attente",
      montantTotalCentimes: 5000,
      devise: "eur",
      createdAt: "2026-12-01T00:00:00.000Z",
      payeeLe: null,
    };
    const lignes = [
      { id: "ligne-1", moduleId: "module-1", prixUnitaireCentimes: 5000 },
    ];
    mocks.select
      .mockReturnValueOnce(construireChaine([commande]))
      .mockReturnValueOnce(construireChaine(lignes));

    const reponse = await GET(creerRequest(CLIENT_ID), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual({ ...commande, lignes });
  });

  it("retourne 404 quand la commande est introuvable", async () => {
    mocks.verifierDroit.mockReturnValue(null);
    mocks.select.mockReturnValue(construireChaine([]));

    const reponse = await GET(creerRequest(CLIENT_ID), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Commande introuvable" });
  });

  it("retourne 400 quand clientId est manquant", async () => {
    mocks.verifierDroit.mockReturnValue(null);

    const reponse = await GET(creerRequest(), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "clientId manquant" });
  });
});

describe("PATCH /api/store/commandes/[id]", () => {
  it("retourne 403 sans droit d'ecriture", async () => {
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await PATCH(creerRequest(CLIENT_ID, { statut: "payee" }), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({ error: "Non autorise" });
  });

  it("retourne 400 avec { error } sur corps invalide", async () => {
    mocks.verifierDroit.mockReturnValue(null);
    mocks.select.mockReturnValue(construireChaine([{ id: COMMANDE_ID }]));

    const reponse = await PATCH(
      creerRequest(CLIENT_ID, { statut: "invalide" }),
      { params: Promise.resolve({ id: COMMANDE_ID }) },
    );

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(typeof corps.error).toBe("string");
  });

  it("retourne 404 quand la commande est introuvable avant mise a jour", async () => {
    mocks.verifierDroit.mockReturnValue(null);
    mocks.select.mockReturnValue(construireChaine([]));

    const reponse = await PATCH(creerRequest(CLIENT_ID, { statut: "payee" }), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Commande introuvable" });
  });

  it("retourne 200 et la commande mise a jour", async () => {
    mocks.verifierDroit.mockReturnValue(null);
    mocks.select.mockReturnValue(construireChaine([{ id: COMMANDE_ID }]));
    const miseAJour = { id: COMMANDE_ID, statut: "payee" };
    mocks.update.mockReturnValue(construireChaine([miseAJour]));

    const reponse = await PATCH(creerRequest(CLIENT_ID, { statut: "payee" }), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual(miseAJour);
  });
});

describe("DELETE /api/store/commandes/[id]", () => {
  it("retourne 403 sans droit de suppression", async () => {
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await DELETE(creerRequest(CLIENT_ID), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({ error: "Non autorise" });
  });

  it("retourne 204 quand la suppression reussit", async () => {
    mocks.verifierDroit.mockReturnValue(null);
    mocks.supprimerAvecAudit.mockResolvedValue({ statut: "ok" });

    const reponse = await DELETE(creerRequest(CLIENT_ID), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(204);
  });

  it("retourne 404 quand la commande est introuvable a supprimer", async () => {
    mocks.verifierDroit.mockReturnValue(null);
    mocks.supprimerAvecAudit.mockResolvedValue({ statut: "introuvable" });

    const reponse = await DELETE(creerRequest(CLIENT_ID), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Introuvable" });
  });

  it("retourne 409 en cas de conflit de cle etrangere", async () => {
    mocks.verifierDroit.mockReturnValue(null);
    mocks.supprimerAvecAudit.mockResolvedValue({ statut: "conflit_fk" });

    const reponse = await DELETE(creerRequest(CLIENT_ID), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(409);
    expect(await reponse.json()).toEqual({
      error:
        "Suppression impossible : d'autres données sont encore rattachées à cette ligne.",
    });
  });
});
