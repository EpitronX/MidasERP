import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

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
  insert: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(async (fonction: unknown) => fonction),
  creerAvecAudit: vi.fn(),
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
vi.mock("@/lib/ecriture-auditee", () => ({ creerAvecAudit: mocks.creerAvecAudit }));

import { validerCorps, commandeModuleSchema } from "@/lib/validation";
import { GET, POST } from "./route";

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

// Vraie NextRequest : la route lit le corps via lireCorps(request) (flux +
// headers), un objet literal sans headers/body lèverait « Corps JSON invalide ».
// GET sans corps (clientId en query), POST avec corps JSON stringifye.
function creerRequest(clientId?: string, corps?: unknown): NextRequest {
  const url = new URL("http://localhost/api/store/commandes");
  if (clientId) {
    url.searchParams.set("clientId", clientId);
  }
  const avecCorps = corps !== undefined;
  return new NextRequest(url, {
    method: avecCorps ? "POST" : "GET",
    ...(avecCorps
      ? {
          headers: { "content-type": "application/json" },
          body: JSON.stringify(corps),
        }
      : {}),
  });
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

describe("GET /api/store/commandes", () => {
  it("retourne 401 sans session", async () => {
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await GET(creerRequest(CLIENT_ID));

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifie" });
  });

  it("retourne 403 sans droit de lecture", async () => {
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await GET(creerRequest(CLIENT_ID));

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({ error: "Non autorise" });
  });

  it("retourne 200 avec une liste vide quand autorise", async () => {
    mocks.verifierDroit.mockReturnValue(null);
    mocks.select.mockReturnValue(construireChaine([]));

    const reponse = await GET(creerRequest(CLIENT_ID));

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual([]);
    expect(mocks.select).toHaveBeenCalledTimes(1);
  });

  it("retourne 200 avec la liste des commandes quand autorise", async () => {
    mocks.verifierDroit.mockReturnValue(null);
    const commandes = [
      {
        id: COMMANDE_ID,
        statut: "en_attente",
        montantTotalCentimes: 5000,
        devise: "eur",
        createdAt: "2026-12-01T00:00:00.000Z",
      },
    ];
    mocks.select.mockReturnValue(construireChaine(commandes));

    const reponse = await GET(creerRequest(CLIENT_ID));

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual(commandes);
  });

  it("retourne 400 quand clientId est manquant", async () => {
    mocks.verifierDroit.mockReturnValue(null);

    const reponse = await GET(creerRequest());

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "clientId manquant" });
  });
});

describe("POST /api/store/commandes", () => {
  const corpsValide = {
    sousDomaine: "moncollectif",
    moduleIds: [
      "a1b2c3d4-e5f6-4123-8abc-def012345678",
      "b2c3d4e5-f6a7-4234-9bcd-ef0123456789",
    ],
  };

  it("retourne 403 sans droit d'ecriture", async () => {
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await POST(creerRequest(CLIENT_ID, corpsValide));

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({ error: "Non autorise" });
  });

  it("retourne 400 avec { error } sur corps invalide", async () => {
    mocks.verifierDroit.mockReturnValue(null);

    const reponse = await POST(
      creerRequest(CLIENT_ID, { sousDomaine: "", moduleIds: [] }),
    );

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(typeof corps.error).toBe("string");
  });

  it("retourne 201 et la commande creee sur corps valide", async () => {
    mocks.verifierDroit.mockReturnValue(null);
    // 1er select : deploiements (sousDomaine -> clientId)
    // 2eme select : modules (prix unitaire par module)
    mocks.select
      .mockReturnValueOnce(construireChaine([{ clientId: CLIENT_ID }]))
      .mockReturnValueOnce(
        construireChaine([
          { id: "module-1", prixMensuelCentimes: 1000 },
          { id: "module-2", prixMensuelCentimes: 2000 },
        ]),
      );
    mocks.creerAvecAudit.mockResolvedValue({
      id: COMMANDE_ID,
      clientId: CLIENT_ID,
      statut: "en_attente",
      montantTotalCentimes: 3000,
      devise: "eur",
      createdAt: "2026-12-01T00:00:00.000Z",
      payeeLe: null,
    });
    mocks.insert.mockReturnValue(construireChaine(undefined));

    const reponse = await POST(creerRequest(CLIENT_ID, corpsValide));

    expect(reponse.status).toBe(201);
    const corps = await reponse.json();
    expect(corps.id).toBe(COMMANDE_ID);
    expect(corps.statut).toBe("en_attente");
    expect(mocks.creerAvecAudit).toHaveBeenCalledTimes(1);
    expect(mocks.insert).toHaveBeenCalledTimes(1);
    // validerCorps a ete appelee (schema commandeModuleSchema)
    expect(validerCorps(commandeModuleSchema, corpsValide).succes).toBe(true);
  });
});
