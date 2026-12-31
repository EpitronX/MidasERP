import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucun appel réseau) ------------------

// src/lib/autorisation : verifierDroit et obtenirSession sont simulés, la
// session n'est jamais vérifiée pour de vrai.
vi.mock("@/lib/autorisation", () => ({
  obtenirSession: vi.fn(),
  verifierDroit: vi.fn(),
}));

// src/lib/erreurs : enregistrerErreur est simulé (aucune écriture DB).
vi.mock("@/lib/erreurs", () => ({
  enregistrerErreur: vi.fn().mockResolvedValue(undefined),
}));

// src/db : le proxy paresseux est simulé pour éviter toute connexion
// Postgres (utile au GET, non testé ici, mais importé par la route).
vi.mock("@/db", () => {
  const d = {
    select: vi.fn(),
    from: vi.fn(),
    leftJoin: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
    insert: vi.fn(),
    values: vi.fn(),
  };
  // Les méthodes intermédiaires de la chaîne renvoient le mock lui-même.
  const self = d;
  vi.mocked(d.select).mockReturnValue(self);
  vi.mocked(d.from).mockReturnValue(self);
  vi.mocked(d.leftJoin).mockReturnValue(self);
  vi.mocked(d.orderBy).mockReturnValue(self);
  vi.mocked(d.insert).mockReturnValue(self);
  vi.mocked(d.values).mockReturnValue(self);
  return { db: d };
});

// @/lib/validation est réel : lireCorps et validerCorps sont justement ce
// que ce test vérifie (borne 64 Ko AVANT parse, schéma d'erreur client).
import { TAILLE_CORPS_JSON_MAX } from "@/lib/validation";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { enregistrerErreur } from "@/lib/erreurs";
import { POST } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);
const obtenirSessionMock = vi.mocked(obtenirSession);
const enregistrerErreurMock = vi.mocked(enregistrerErreur);

const ID_UTILISATEUR = "11111111-1111-1111-1111-111111111111";
const session = {
  userId: ID_UTILISATEUR,
  role: "artiste",
  expiresAt: Date.now() + 1000 * 60 * 60 * 12,
};

const URL_ROUTE = "http://localhost/api/erreurs";

// Une chaîne est passée telle quelle (corps brut non JSON), un objet est
// sérialisé : JSON.stringify.
const creerRequestPost = (corps: unknown): NextRequest =>
  new NextRequest(URL_ROUTE, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof corps === "string" ? corps : JSON.stringify(corps),
  });

beforeEach(() => {
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "test-session-secret-1234567890123456");
  // Défaut : droit d'écriture accordé, session présente.
  verifierDroitMock.mockReturnValue(null);
  obtenirSessionMock.mockReturnValue(session);
  enregistrerErreurMock.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("POST /api/erreurs", () => {
  it("renvoie 401 avant toute lecture du corps quand le droit d'écriture manque", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non authentifié" }, { status: 401 }),
    );

    // Corps délibérément invalide : si la route lisait le corps avant le
    // refus, elle renverrait 400 — le 401 prouve l'ordre vérifié.
    const reponse = await POST(creerRequestPost("{"));

    expect(reponse.status).toBe(401);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "erreursApplication",
      "ecriture",
    );
    expect(obtenirSessionMock).not.toHaveBeenCalled();
    expect(enregistrerErreurMock).not.toHaveBeenCalled();
  });

  it("renvoie 403 avant toute lecture du corps sans droit d'écriture", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorisé" }, { status: 403 }),
    );

    const reponse = await POST(creerRequestPost("{"));

    expect(reponse.status).toBe(403);
    expect(obtenirSessionMock).not.toHaveBeenCalled();
    expect(enregistrerErreurMock).not.toHaveBeenCalled();
  });

  it("renvoie 400 { error } pour un corps non JSON (plus de 500)", async () => {
    const reponse = await POST(creerRequestPost("{"));

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toEqual({ error: "Corps JSON invalide" });
    expect(obtenirSessionMock).not.toHaveBeenCalled();
    expect(enregistrerErreurMock).not.toHaveBeenCalled();
  });

  it("renvoie 400 { error } pour un corps absent", async () => {
    const reponse = await POST(
      new NextRequest(URL_ROUTE, {
        method: "POST",
        headers: { "content-type": "application/json" },
      }),
    );

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toEqual({ error: "Corps JSON invalide" });
    expect(enregistrerErreurMock).not.toHaveBeenCalled();
  });

  it("renvoie 413 { error } pour un corps au-delà de la borne 64 Ko", async () => {
    const grosCorps = "a".repeat(TAILLE_CORPS_JSON_MAX + 1024);

    const reponse = await POST(creerRequestPost(grosCorps));

    expect(reponse.status).toBe(413);
    const corps = await reponse.json();
    expect(corps).toEqual({ error: "Corps trop volumineux" });
    expect(enregistrerErreurMock).not.toHaveBeenCalled();
  });

  it("renvoie 400 { error } quand le schéma rejette le corps (message > 2000)", async () => {
    const reponse = await POST(
      creerRequestPost({ message: "x".repeat(2001) }),
    );

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(typeof corps.error).toBe("string");
    expect(enregistrerErreurMock).not.toHaveBeenCalled();
  });

  it("renvoie 204 et enregistre l'erreur avec l'utilisateurId de la session", async () => {
    const corpsValide = {
      message: "Erreur de rendu",
      pile: "TypeError: undefined n'est pas une fonction",
      route: "/evenements",
    };

    const reponse = await POST(creerRequestPost(corpsValide));

    expect(reponse.status).toBe(204);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "erreursApplication",
      "ecriture",
    );
    expect(obtenirSessionMock).toHaveBeenCalledWith(expect.anything());
    expect(enregistrerErreurMock).toHaveBeenCalledTimes(1);
    expect(enregistrerErreurMock).toHaveBeenCalledWith({
      type: "client",
      message: corpsValide.message,
      pile: corpsValide.pile,
      route: corpsValide.route,
      // Déduit de la session, jamais du corps (anti-usurpation).
      utilisateurId: ID_UTILISATEUR,
    });
  });

  it("renvoie 204 avec utilisateurId null en l'absence de session", async () => {
    obtenirSessionMock.mockReturnValue(null);

    const reponse = await POST(
      creerRequestPost({ message: "Erreur anonyme" }),
    );

    expect(reponse.status).toBe(204);
    expect(enregistrerErreurMock).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "client",
        message: "Erreur anonyme",
        pile: null,
        route: null,
        utilisateurId: null,
      }),
    );
  });
});
