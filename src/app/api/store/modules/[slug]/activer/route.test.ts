import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks : aucune connexion Postgres, aucun appel HTTP reel ---------------
// @/db : le proxy paresseux est remplace pour qu'aucun appel vers Postgres
// ne soit possible (getDb n'est jamais appele).
vi.mock("@/db", () => {
  const d = {
    select: vi.fn(),
    from: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(),
    insert: vi.fn(),
    values: vi.fn(),
    onConflictDoUpdate: vi.fn(),
    returning: vi.fn(),
  };
  // Les methodes intermediaires de la chaine renvoient le mock lui-meme.
  const self = d;
  vi.mocked(d.select).mockReturnValue(self);
  vi.mocked(d.from).mockReturnValue(self);
  vi.mocked(d.where).mockReturnValue(self);
  vi.mocked(d.insert).mockReturnValue(self);
  vi.mocked(d.values).mockReturnValue(self);
  vi.mocked(d.onConflictDoUpdate).mockReturnValue(self);
  return { db: d };
});

// @/lib/autorisation : verifierDroit est simule (pas de jeton de session,
// ni de SESSION_SECRET verifie pour de vrai). La route activer utilise
// l'en-tete x-registre-secret plutot que verifierDroit, mais on mock par
// coherance avec les autres tests de routes.
vi.mock("@/lib/autorisation", () => ({
  verifierDroit: vi.fn(),
}));

import { db } from "@/db";
import { verifierDroit } from "@/lib/autorisation";
import { POST } from "./route";

const dbMock = db as unknown as {
  limit: ReturnType<typeof vi.fn>;
  returning: ReturnType<typeof vi.fn>;
};
const verifierDroitMock = vi.mocked(verifierDroit);

const SLUG = "module-gratuit-test";
const SECRET_REGISTRE = "registre-secret-test-unitaire";
const CLIENT_ID_APPELANT = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function creerRequest({
  corps,
  headers,
  jsonInvalide,
}: {
  corps?: unknown;
  headers?: Record<string, string>;
  jsonInvalide?: boolean;
}): NextRequest {
  const headersInit: Record<string, string> = { ...headers };
  if (corps !== undefined && !jsonInvalide) {
    headersInit["content-type"] = "application/json";
  }
  return new NextRequest(`http://localhost/api/store/modules/${SLUG}/activer`, {
    method: "POST",
    headers: headersInit,
    ...(jsonInvalide
      ? { body: "{json invalide" }
      : corps !== undefined
        ? { body: JSON.stringify(corps) }
        : {}),
  });
}

function headersValides(
  extra?: Record<string, string>,
): Record<string, string> {
  return {
    "x-registre-secret": SECRET_REGISTRE,
    "x-client-id": CLIENT_ID_APPELANT,
    ...extra,
  };
}

const params = { params: Promise.resolve({ slug: SLUG }) };

const moduleGratuit = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  prixMensuelCentimes: null,
} as unknown as { id: string; prixMensuelCentimes: number | null };

const deploiement = {
  clientId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
} as unknown as { clientId: string };

const abonnementCree = {
  id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  clientId: deploiement.clientId,
  moduleId: moduleGratuit.id,
  prixMensuelCentimes: 0,
  actif: true,
} as unknown as {
  id: string;
  clientId: string;
  moduleId: string;
  prixMensuelCentimes: number;
  actif: boolean;
};

beforeEach(() => {
  vi.clearAllMocks();
  // Garde-fou : pas de connexion Postgres accidentelle ni de secret de session.
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
  // Par defaut, REGISTRE_SECRET n'est pas stubbe (test 503 si non surcharge).
  verifierDroitMock.mockReturnValue(null);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/store/modules/[slug]/activer", () => {
  it("renvoie 503 quand REGISTRE_SECRET n'est pas configure", async () => {
    // REGISTRE_SECRET n'est pas stubbe : process.env.REGISTRE_SECRET est undefined.
    const reponse = await POST(
      creerRequest({ corps: { sousDomaine: "moncollectif" } }),
      params,
    );

    expect(reponse.status).toBe(503);
    expect(await reponse.json()).toEqual({
      error: "Erreur de configuration serveur",
    });
  });

  it("renvoie 401 quand l'en-tete x-registre-secret est absent", async () => {
    vi.stubEnv("REGISTRE_SECRET", SECRET_REGISTRE);

    const reponse = await POST(
      creerRequest({ corps: { sousDomaine: "moncollectif" } }),
      params,
    );

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifié" });
  });

  it("renvoie 401 quand l'en-tete x-registre-secret est incorrect", async () => {
    vi.stubEnv("REGISTRE_SECRET", SECRET_REGISTRE);

    const reponse = await POST(
      creerRequest({
        corps: { sousDomaine: "moncollectif" },
        headers: { "x-registre-secret": "mauvais-secret" },
      }),
      params,
    );

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifié" });
  });

  it("renvoie 400 quand l'en-tete X-CLIENT-ID est absent", async () => {
    vi.stubEnv("REGISTRE_SECRET", SECRET_REGISTRE);

    const reponse = await POST(
      creerRequest({
        corps: { clientId: deploiement.clientId, sousDomaine: "moncollectif" },
        headers: { "x-registre-secret": SECRET_REGISTRE },
      }),
      params,
    );

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({
      error: "En-tête X-CLIENT-ID manquant",
    });
  });

  it("renvoie 403 quand X-CLIENT-ID ne correspond pas au sous-domaine", async () => {
    vi.stubEnv("REGISTRE_SECRET", SECRET_REGISTRE);
    // Module gratuit trouve, deploiement trouve (clientId = bbbb...),
    // mais l'en-tête X-CLIENT-ID contient un autre clientId.
    // UUID valide (version 4, variant RFC4122) different de CLIENT_ID_APPELANT.
    const autreClientId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    vi.mocked(dbMock.limit)
      .mockResolvedValueOnce([moduleGratuit]) // select modules
      .mockResolvedValueOnce([deploiement]); // select deploiements (clientId = bbbb...)

    const reponse = await POST(
      creerRequest({
        corps: { clientId: deploiement.clientId, sousDomaine: "moncollectif" },
        headers: {
          "x-registre-secret": SECRET_REGISTRE,
          "x-client-id": autreClientId,
        },
      }),
      params,
    );

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({
      error: "Non autorisé : le sous-domaine ne vous appartient pas",
    });
  });

  it("renvoie 404 quand le sous-domaine est inconnu (header correct)", async () => {
    vi.stubEnv("REGISTRE_SECRET", SECRET_REGISTRE);
    // Module gratuit trouve, deploiement introuvable.
    vi.mocked(dbMock.limit)
      .mockResolvedValueOnce([moduleGratuit]) // select modules
      .mockResolvedValueOnce([]); // select deploiements -> vide

    const reponse = await POST(
      creerRequest({
        corps: {
          clientId: deploiement.clientId,
          sousDomaine: "sous-domaine-inconnu",
        },
        headers: headersValides(),
      }),
      params,
    );

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Sous-domaine inconnu" });
  });

  it("renvoie 404 quand le module est introuvable ou payant (header correct)", async () => {
    vi.stubEnv("REGISTRE_SECRET", SECRET_REGISTRE);
    // Aucun module avec ce slug.
    vi.mocked(dbMock.limit).mockResolvedValueOnce([]);

    const reponse = await POST(
      creerRequest({
        corps: { clientId: deploiement.clientId, sousDomaine: "moncollectif" },
        headers: headersValides(),
      }),
      params,
    );

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({
      error: "Module introuvable ou payant (passer par le panier).",
    });
  });

  it("renvoie 201 a la creation d'un abonnement module gratuit", async () => {
    vi.stubEnv("REGISTRE_SECRET", SECRET_REGISTRE);
    // Module gratuit trouve, deploiement trouve, aucun abonnement existant,
    // l'insertion retourne la nouvelle ligne.
    vi.mocked(dbMock.limit)
      .mockResolvedValueOnce([moduleGratuit]) // select modules
      .mockResolvedValueOnce([deploiement]) // select deploiements
      .mockResolvedValueOnce([]); // select abonnements existants -> vide
    vi.mocked(dbMock.returning).mockResolvedValueOnce([abonnementCree]);

    const reponse = await POST(
      creerRequest({
        corps: { clientId: deploiement.clientId, sousDomaine: "moncollectif" },
        headers: headersValides(),
      }),
      params,
    );

    expect(reponse.status).toBe(201);
    expect(await reponse.json()).toEqual(abonnementCree);
  });

  it("renvoie 200 a la reactivation d'un abonnement module gratuit existant", async () => {
    vi.stubEnv("REGISTRE_SECRET", SECRET_REGISTRE);
    // Module gratuit trouve, deploiement trouve, abonnement existant,
    // l'upsert retourne la ligne.
    vi.mocked(dbMock.limit)
      .mockResolvedValueOnce([moduleGratuit]) // select modules
      .mockResolvedValueOnce([deploiement]) // select deploiements
      .mockResolvedValueOnce([{ id: abonnementCree.id }]); // select abonnements existant
    vi.mocked(dbMock.returning).mockResolvedValueOnce([abonnementCree]);

    const reponse = await POST(
      creerRequest({
        corps: { clientId: deploiement.clientId, sousDomaine: "moncollectif" },
        headers: headersValides(),
      }),
      params,
    );

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual(abonnementCree);
  });

  it("renvoie 400 quand le corps JSON est invalide", async () => {
    vi.stubEnv("REGISTRE_SECRET", SECRET_REGISTRE);

    const reponse = await POST(
      creerRequest({
        jsonInvalide: true,
        headers: headersValides(),
      }),
      params,
    );

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "Corps JSON invalide" });
  });

  it("renvoie 400 quand la validation du corps echoue (sousDomaine manquant)", async () => {
    vi.stubEnv("REGISTRE_SECRET", SECRET_REGISTRE);

    const reponse = await POST(
      creerRequest({
        corps: {},
        headers: headersValides(),
      }),
      params,
    );

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(typeof corps.error).toBe("string");
  });

  it("renvoie 403 quand le clientId du corps ne correspond pas au sous-domaine (anti-IDOR, defense en profondeur)", async () => {
    vi.stubEnv("REGISTRE_SECRET", SECRET_REGISTRE);
    // Module gratuit trouve, deploiement trouve, mais clientId du corps different.
    // UUID valide (version 4, variant RFC4122) different de CLIENT_ID_APPELANT.
    const autreClientId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    vi.mocked(dbMock.limit)
      .mockResolvedValueOnce([moduleGratuit]) // select modules
      .mockResolvedValueOnce([deploiement]); // select deploiements (clientId = bbbb...)

    const reponse = await POST(
      creerRequest({
        corps: { clientId: autreClientId, sousDomaine: "moncollectif" },
        headers: headersValides(),
      }),
      params,
    );

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({
      error: "Accès refusé : clientId ne correspond pas au sous-domaine",
    });
  });
});
