import { type NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
  update: vi.fn(),
  supprimerAvecAudit: vi.fn(),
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
vi.mock("@/lib/ecriture-auditee", () => ({
  supprimerAvecAudit: mocks.supprimerAvecAudit,
}));

import { GET } from "./route";

// --- Helpers -----------------------------------------------------------------
const CLIENT_ID = "11111111-1111-1111-1111-111111111111";
const COMMANDE_ID = "22222222-2222-2222-2222-222222222222";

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

// Simuler un objet session complet comme obtainSession retourne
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
describe("GET /api/store/commandes/[id]", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("retourne 401 sans session", async () => {
    // Pas de cookie session, obtenirSession renvoie null
    mocks.obtenirSession.mockReturnValue(null);
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await GET(creerRequest(CLIENT_ID), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifie" });
  });

  it("retourne 403 sans droit d'lecture", async () => {
    // Session valide mais pas de droit de lecture sur "commandes"
    const sessionValide = creerSession("user-123", "artiste");
    mocks.obtenirSession.mockReturnValue(sessionValide);
    // verifierDroit renvoie 403 car le role "artiste" n'a pas le droit "lecture" sur "commandes"
    mocks.verifierDroit.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await GET(creerRequest(CLIENT_ID), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({ error: "Non autorise" });
  });

  it("retourne 200 avec la commande et ses lignes quand elle est trouvee et session valide", async () => {
    // Session valide avec role ayant le droit de lecture
    const sessionValide = creerSession("user-123", "gestionnaire");
    mocks.obtenirSession.mockReturnValue(sessionValide);
    mocks.verifierDroit.mockReturnValue(null); // droit valide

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

  it("retourne 404 quand la commande est introuvable (avec session valide)", async () => {
    // Session valide mais commande inexistante
    const sessionValide = creerSession("user-123", "gestionnaire");
    mocks.obtenirSession.mockReturnValue(sessionValide);
    mocks.verifierDroit.mockReturnValue(null);

    mocks.select.mockReturnValue(construireChaine([]));

    const reponse = await GET(creerRequest(CLIENT_ID), {
      params: Promise.resolve({ id: COMMANDE_ID }),
    });

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Commande introuvable" });
  });
});
