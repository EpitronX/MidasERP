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
    returning: vi.fn(),
  };
  // Les methodes intermediaires de la chaine renvoient le mock lui-meme.
  const self = d;
  vi.mocked(d.select).mockReturnValue(self);
  vi.mocked(d.from).mockReturnValue(self);
  vi.mocked(d.where).mockReturnValue(self);
  vi.mocked(d.insert).mockReturnValue(self);
  vi.mocked(d.values).mockReturnValue(self);
  return { db: d };
});

// @/lib/limiteur : MOCKÉ (API async Postgres) — le vrai module n'est pas
// testé ici (couvert par src/lib/limiteur.test.ts), on vérifie seulement
// que la route appelle bien les fonctions avec la bonne clé.
vi.mock("@/lib/limiteur", () => ({
  estLimite: vi.fn(),
  enregistrerEchec: vi.fn(),
  reinitialiser: vi.fn(),
}));

import { db } from "@/db";
import { estLimite, enregistrerEchec, reinitialiser } from "@/lib/limiteur";
import { POST } from "./route";

const dbMock = db as unknown as {
  select: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  values: ReturnType<typeof vi.fn>;
  returning: ReturnType<typeof vi.fn>;
};

const SLUG = "module-publie";
const IP = "198.51.100.42";
// Clé attendue par la route : `store:signalement:<ip>` (contrat verifie
// par les tests de depassement ci-dessous).
const CLE = `store:signalement:${IP}`;

const MODULE_APPROUVE = {
  id: "11111111-1111-1111-1111-111111111111",
  statut: "approuve",
};
const MODULE_SOUMIS = {
  id: "22222222-2222-2222-2222-222222222222",
  statut: "soumis",
};
const MODULE_REJETE = {
  id: "33333333-3333-3333-3333-333333333333",
  statut: "rejete",
};

const SIGNALEMENT_CREE = {
  id: "44444444-4444-4444-4444-444444444444",
  moduleId: MODULE_APPROUVE.id,
  motif: "Fonctionnalite trompeuse",
  statut: "ouvert",
};

const CORPS_VALIDE = { motif: "Fonctionnalite trompeuse" };

function creerRequest(corps: unknown): NextRequest {
  return new NextRequest(
    `http://localhost/api/store/modules/${SLUG}/signalements`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": IP,
      },
      body: JSON.stringify(corps),
    },
  );
}

const params = {
  params: Promise.resolve({ slug: SLUG }),
};

beforeEach(() => {
  vi.clearAllMocks();
  // Garde-fou : pas de connexion Postgres accidentelle.
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  // Limiteur mocké : par défaut pas limité, pas d'erreur.
  vi.mocked(estLimite).mockResolvedValue(false);
  vi.mocked(enregistrerEchec).mockResolvedValue(undefined);
  vi.mocked(reinitialiser).mockResolvedValue(undefined);
  // Defaut : module approuve trouve, insertion qui retourne la ligne creee.
  vi.mocked(dbMock.limit).mockResolvedValue([MODULE_APPROUVE]);
  vi.mocked(dbMock.returning).mockResolvedValue([SIGNALEMENT_CREE]);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/store/modules/[slug]/signalements", () => {
  it("renvoie 404 Introuvable quand le module n'existe pas", async () => {
    vi.mocked(dbMock.limit).mockResolvedValue([]);

    const reponse = await POST(creerRequest(CORPS_VALIDE), params);

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Introuvable" });
    // Aucun signalement enregistre pour un module inexistant.
    expect(dbMock.values).not.toHaveBeenCalled();
    expect(dbMock.returning).not.toHaveBeenCalled();
  });

  it("renvoie 404 Introuvable (pas d'oracle) pour un module soumis", async () => {
    vi.mocked(dbMock.limit).mockResolvedValue([MODULE_SOUMIS]);

    const reponse = await POST(creerRequest(CORPS_VALIDE), params);

    // Meme code et meme corps que le module absent : impossible de
    // distinguer un module soumis d'un module inconnu.
    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Introuvable" });
    // Aucune insertion : le refus a lieu avant le corps et avant l'ecriture.
    expect(dbMock.insert).not.toHaveBeenCalled();
    expect(dbMock.values).not.toHaveBeenCalled();
  });

  it("renvoie 404 Introuvable pour un module rejete", async () => {
    vi.mocked(dbMock.limit).mockResolvedValue([MODULE_REJETE]);

    const reponse = await POST(creerRequest(CORPS_VALIDE), params);

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Introuvable" });
    expect(dbMock.values).not.toHaveBeenCalled();
  });

  it("renvoie 201 et cree le signalement pour un module approuve", async () => {
    const reponse = await POST(creerRequest(CORPS_VALIDE), params);

    expect(reponse.status).toBe(201);
    expect(await reponse.json()).toEqual(SIGNALEMENT_CREE);
    expect(dbMock.values).toHaveBeenCalledWith(
      expect.objectContaining({
        moduleId: MODULE_APPROUVE.id,
        motif: CORPS_VALIDE.motif,
      }),
    );
    expect(dbMock.returning).toHaveBeenCalledTimes(1);
  });

  it("renvoie 400 quand le corps est invalide (motif manquant)", async () => {
    const reponse = await POST(creerRequest({}), params);

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(typeof corps.error).toBe("string");
    // La validation precede toute insertion.
    expect(dbMock.values).not.toHaveBeenCalled();
  });

  it("renvoie 413 quand le corps depasse 64 Ko", async () => {
    // JSON de ~70 Ko > TAILLE_CORPS_JSON_MAX (64 * 1024) : borne posee par
    // lireCorps avant parse, donc jamais d'insertion pour un corps geant.
    const reponse = await POST(
      creerRequest({ motif: "x".repeat(70_000) }),
      params,
    );

    expect(reponse.status).toBe(413);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(typeof corps.error).toBe("string");
    expect(dbMock.values).not.toHaveBeenCalled();
    expect(dbMock.returning).not.toHaveBeenCalled();
  });

  it("renvoie 429 avec retry-after quand le plafond de l'IP est atteint", async () => {
    // Le limiteur mocké renvoie true (plafond atteint).
    vi.mocked(estLimite).mockResolvedValue(true);

    const reponse = await POST(creerRequest(CORPS_VALIDE), params);

    expect(reponse.status).toBe(429);
    expect(reponse.headers.get("retry-after")).toBe("900");
    expect(await reponse.json()).toMatchObject({ error: expect.any(String) });
    // Le refus precede toute lecture de la base (pas d'oracle via 429) :
    // la chaine db.select n'est meme pas demarree.
    expect(dbMock.select).not.toHaveBeenCalled();
    expect(dbMock.limit).not.toHaveBeenCalled();
    expect(dbMock.values).not.toHaveBeenCalled();
    expect(estLimite).toHaveBeenCalledWith(CLE);
    expect(enregistrerEchec).not.toHaveBeenCalled();
  });

  it("compte chaque tentative et bloque au 6e appel (estLimite passe à true)", async () => {
    // Simuler la progression : 5 premiers appels -> false, 6e -> true
    let appel = 0;
    vi.mocked(estLimite).mockImplementation(async () => {
      appel += 1;
      return appel > 5;
    });

    // 5 premiers envois -> 201
    for (let i = 0; i < 5; i++) {
      const reponse = await POST(creerRequest(CORPS_VALIDE), params);
      expect(reponse.status).toBe(201);
    }

    // 6e envoi -> 429
    const sixieme = await POST(creerRequest(CORPS_VALIDE), params);
    expect(sixieme.status).toBe(429);
    expect(sixieme.headers.get("retry-after")).toBe("900");
    expect(dbMock.returning).toHaveBeenCalledTimes(5);
    expect(estLimite).toHaveBeenCalledTimes(6);
    expect(enregistrerEchec).toHaveBeenCalledTimes(5);
  });
});
