import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucun e-mail Brevo réel) ------------

// src/db : le proxy paresseux est simulé — `insert` renvoie une ligne
// créée, `select` une liste vide (le chemin session cherche l'auteur puis
// le GET renvoie la liste). La chaîne select est "thenable" : from/where/
// orderBy/limit s'enchaînent dans n'importe quel ordre (le GET enchaîne
// orderBy().limit()) et un `await` de la chaîne renvoie la liste.
vi.mock("@/db", () => {
  const chaineInsert = {
    values: vi.fn().mockReturnThis(),
    returning: vi.fn().mockResolvedValue([
      { id: "11111111-1111-4111-8111-111111111111", statut: "ouvert" },
    ]),
  };
  const chaineSelect = {
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    then: (
      onFulfilled?: (v: unknown[]) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => Promise.resolve<unknown[]>([]).then(onFulfilled, onRejected),
  };
  return {
    db: {
      insert: vi.fn().mockReturnValue(chaineInsert),
      select: vi.fn().mockReturnValue(chaineSelect),
    },
  };
});

// src/lib/autorisation : session et jeton sont pilotés par test (voir
// `beforeEach`) ; `estAutorise` représente l'entrée de la MATRICE
// (deny-by-default, src/lib/autorisation.ts).
// Pour le chemin API (jeton), on simule obtenirJetonApiPublique avec cleId
// et estAutoriseParScope (toujours true car ce canal est ouvert à tout scope).
vi.mock("@/lib/autorisation", () => ({
  estAutorise: vi.fn(),
  obtenirSession: vi.fn(),
  obtenirJetonApiPublique: vi.fn().mockResolvedValue({
    cleId: "cle-test-123",
    clientId: "client-test",
    scopes: [] as string[],
    expiresAt: Date.now() + 3_600_000,
  }),
  estAutoriseParScope: vi.fn().mockReturnValue(true),
}));

import {
  estAutorise,
  obtenirJetonApiPublique,
  obtenirSession,
} from "@/lib/autorisation";
import {
  DEFAUT_ECRITURE,
  nombreClesDebit,
  reinitialiserDebit,
} from "@/lib/limiteur-api-publique";
import { db } from "@/db";
import { GET, POST } from "./route";

// Le vrai Bearer Ed25519 n'est pas nécessaire : le jeton est simulé par
// le mock ci-dessus (la route ne lit que sa présence, jamais son contenu).
// JETON_VALIDE n'est plus utilisé directement (mocké via vi.mock)
// const JETON_VALIDE = { ... };
const SESSION_EDITEUR = {
  userId: "u-test",
  role: "editeur",
  expiresAt: Date.now() + 3_600_000,
};
const CORPS_VALIDE = JSON.stringify({
  titre: "Test T-048h",
  description: "Contrôle du plafond d'écriture",
  page: "/test",
});

function requeteGet(ip: string): NextRequest {
  return new NextRequest("http://localhost/api/public/demandes-amelioration", {
    method: "GET",
    headers: { "x-forwarded-for": ip },
  });
}

function requetePost(ip: string, corps: string): NextRequest {
  return new NextRequest("http://localhost/api/public/demandes-amelioration", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: corps,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  reinitialiserDebit();
  // Configuration absente = notification e-mail désactivée silencieusement
  // (règle « dégradation silencieuse si config absente ») : aucun fetch
  // Brevo ne peut partir même si le shell du développeur porte les variables.
  vi.stubEnv("BREVO_CLE_API_TRANSACTIONNEL", "");
  vi.stubEnv("FEEDBACK_EMAIL_DESTINATAIRE", "");
  // Défauts : sans session, jeton API valide, MATRICE qui autorise —
  // chaque test déborde ce qu'il veut tester.
  vi.mocked(obtenirSession).mockReturnValue(null);
  vi.mocked(estAutorise).mockReturnValue(true);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/public/demandes-amelioration", () => {
  it("crée une demande via une clé API valide, même sans aucun scope (D5)", async () => {
    const reponse = await POST(requetePost("198.51.100.1", CORPS_VALIDE));
    expect(reponse.status).toBe(201);
    await expect(reponse.json()).resolves.toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      statut: "ouvert",
    });
    // D5 : le jeton de test porte `scopes: []` et passe quand même — aucun
    // contrôle de scope sur ce canal (choix produit documenté, arbitrage
    // ouvert cf. rapport T-048h) ; la MATRICE n'intervient pas en chemin
    // API, seulement la validation du jeton.
    expect(estAutorise).not.toHaveBeenCalled();
  });

  it("refuse avec 429 { error } au dépassement du plafond d'écriture", async () => {
    const ip = "198.51.100.2";
    // Le POST explicite DEFAUT_ECRITURE (30 requêtes / 60 s) : le quota
    // d'écriture P2-1 est corrigé (l'audit T-048h notait le défaut de
    // module DEFAUT_LECTURE, 120/min). La 31e requête est refusée.
    for (let i = 0; i < DEFAUT_ECRITURE.maxRequetes; i += 1) {
      const reponse = await POST(requetePost(ip, CORPS_VALIDE));
      expect(reponse.status).toBe(201);
    }
    const refus = await POST(requetePost(ip, CORPS_VALIDE));
    expect(refus.status).toBe(429);
    expect(refus.headers.get("retry-after")).toBe("60");
    const donnees = await refus.json();
    expect(donnees).toEqual({
      error: "Trop de requêtes, réessayez plus tard",
    });
    // La clé/IP ne fuite jamais dans la réponse.
    expect(JSON.stringify(donnees)).not.toContain(ip);
  });

  it("refuse 401 { error } sans session ni jeton API", async () => {
    vi.mocked(obtenirJetonApiPublique).mockResolvedValue(null);
    const reponse = await POST(requetePost("198.51.100.3", CORPS_VALIDE));
    expect(reponse.status).toBe(401);
    await expect(reponse.json()).resolves.toEqual({
      error: "Authentification requise (session ou jeton API)",
    });
  });

  it("refuse 400 { error } sur un corps invalide (validation zod)", async () => {
    const reponse = await POST(
      requetePost("198.51.100.4", JSON.stringify({ titre: "" })),
    );
    expect(reponse.status).toBe(400);
    const donnees = await reponse.json();
    expect(donnees).toEqual({ error: expect.any(String) });
  });

  it("passe par la MATRICE (deny-by-default) sur le chemin session", async () => {
    vi.mocked(obtenirSession).mockReturnValue({
      userId: "u-test",
      role: "gestionnaire",
      expiresAt: Date.now() + 3_600_000,
    });
    const reponse = await POST(requetePost("198.51.100.5", CORPS_VALIDE));
    expect(reponse.status).toBe(201);
    expect(estAutorise).toHaveBeenCalledWith(
      "gestionnaire",
      "demandesAmelioration",
      "ecriture",
    );
    // La session prime sur un éventuel jeton : le jeton n'est même pas lu.
    expect(obtenirJetonApiPublique).not.toHaveBeenCalled();
  });

  it("refuse 431 sur un en-tête Authorization trop long, sans consommer de débit", async () => {
    const requete = new NextRequest(
      "http://localhost/api/public/demandes-amelioration",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "198.51.100.8",
          authorization: `Bearer ${"a".repeat(5000)}`,
        },
        body: CORPS_VALIDE,
      },
    );
    const avant = nombreClesDebit();
    const reponse = await POST(requete);
    expect(reponse.status).toBe(431);
    await expect(reponse.json()).resolves.toEqual({
      error: "En-tête Authorization trop long",
    });
    expect(nombreClesDebit()).toBe(avant);
  });
});

describe("GET /api/public/demandes-amelioration", () => {
  it("renvoie la liste pour le rôle editeur authentifié", async () => {
    vi.mocked(obtenirSession).mockReturnValue(SESSION_EDITEUR);
    const reponse = await GET(requeteGet("198.51.100.6"));
    expect(reponse.status).toBe(200);
    await expect(reponse.json()).resolves.toEqual([]);
    expect(estAutorise).toHaveBeenCalledWith(
      "editeur",
      "demandesAmelioration",
      "lecture",
    );
  });

  it("refuse avec 429 { error } au dépassement du plafond de lecture", async () => {
    vi.mocked(obtenirSession).mockReturnValue(SESSION_EDITEUR);
    const ip = "198.51.100.7";
    // Plafond de lecture inline dans la route (360 requêtes / 60 s).
    for (let i = 0; i < 360; i += 1) {
      const reponse = await GET(requeteGet(ip));
      expect(reponse.status).toBe(200);
    }
    const refus = await GET(requeteGet(ip));
    expect(refus.status).toBe(429);
    expect(refus.headers.get("retry-after")).toBe("60");
    await expect(refus.json()).resolves.toEqual({
      error: "Trop de requêtes, réessayez plus tard",
    });
  });

  it("refuse 401 { error } quand aucune session n'existe (non authentifié)", async () => {
    // obtenirSession est mocké null dans beforeEach : pas de cookie du tout.
    const reponse = await GET(requeteGet("198.51.100.9"));
    expect(reponse.status).toBe(401);
    await expect(reponse.json()).resolves.toEqual({
      error: "Non authentifié",
    });
    // La MATRICE n'est pas interrogée : on ne sait pas encore qui c'est
    // (convention verifierDroit, src/lib/autorisation.ts :293-294).
    expect(estAutorise).not.toHaveBeenCalled();
  });

  it("refuse 403 { error } avec session mais rôle refusé par la MATRICE", async () => {
    vi.mocked(obtenirSession).mockReturnValue({
      userId: "u-test",
      role: "gestionnaire",
      expiresAt: Date.now() + 3_600_000,
    });
    vi.mocked(estAutorise).mockReturnValue(false);
    const reponse = await GET(requeteGet("198.51.100.10"));
    expect(reponse.status).toBe(403);
    await expect(reponse.json()).resolves.toEqual({ error: "Non autorisé" });
    expect(estAutorise).toHaveBeenCalledWith(
      "gestionnaire",
      "demandesAmelioration",
      "lecture",
    );
  });

  it("borne la liste au plafond LIMITE_LISTE (100) après le tri", async () => {
    vi.mocked(obtenirSession).mockReturnValue(SESSION_EDITEUR);
    // Même instance de chaîne que celle consommée par la route : on vérifie
    // que .limit(100) est bien appelé (liste non bornée = P3-1 d'audit).
    const chaine = db.select() as unknown as {
      limit: ReturnType<typeof vi.fn>;
      orderBy: ReturnType<typeof vi.fn>;
    };
    const reponse = await GET(requeteGet("198.51.100.11"));
    expect(reponse.status).toBe(200);
    expect(chaine.orderBy).toHaveBeenCalled();
    expect(chaine.limit).toHaveBeenCalledWith(100);
    await expect(reponse.json()).resolves.toEqual([]);
  });
});
