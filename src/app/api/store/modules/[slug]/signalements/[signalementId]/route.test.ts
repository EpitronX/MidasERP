import { NextRequest, NextResponse } from "next/server";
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
    update: vi.fn(),
    set: vi.fn(),
    returning: vi.fn(),
  };
  // Les methodes intermediaires de la chaine renvoient le mock lui-meme.
  const self = d;
  vi.mocked(d.select).mockReturnValue(self);
  vi.mocked(d.from).mockReturnValue(self);
  vi.mocked(d.where).mockReturnValue(self);
  vi.mocked(d.update).mockReturnValue(self);
  vi.mocked(d.set).mockReturnValue(self);
  return { db: d };
});

// @/lib/autorisation : verifierDroit et obtenirSession sont simules (pas de
// jeton de session, ni de SESSION_SECRET verifie pour de vrai).
vi.mock("@/lib/autorisation", () => ({
  verifierDroit: vi.fn(),
  obtenirSession: vi.fn(),
}));

import { db } from "@/db";
import type { modulesSignalements } from "@/db/schema";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { PATCH } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);
const obtenirSessionMock = vi.mocked(obtenirSession);
const dbMock = db as unknown as {
  limit: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  returning: ReturnType<typeof vi.fn>;
};

const SLUG = "module-signale";
const SIGNALEMENT_ID = "550e8400-e29b-41d4-a716-446655440000";
const USER_ID = "33333333-3333-3333-3333-333333333333";

function creerRequest(corps?: unknown): NextRequest {
  return new NextRequest(
    `http://localhost/api/store/modules/${SLUG}/signalements/${SIGNALEMENT_ID}`,
    {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(corps ?? {}),
    },
  );
}

const params = {
  params: Promise.resolve({ slug: SLUG, signalementId: SIGNALEMENT_ID }),
};

// Session telle que retournee par obtenirSession (src/lib/auth.ts).
const session = {
  userId: USER_ID,
  role: "gestionnaire",
  expiresAt: Date.now() + 60 * 60 * 1000,
};

const signalementExistant = {
  id: SIGNALEMENT_ID,
  statut: "signale",
} as unknown as typeof modulesSignalements.$inferSelect;

const signalementTraite = {
  ...signalementExistant,
  statut: "resolu",
  traitePar: USER_ID,
};

beforeEach(() => {
  vi.clearAllMocks();
  // Garde-fou : pas de connexion Postgres accidentelle ni de secret de session.
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
  // Defaut : droit d'ecriture sur "modulesSignalements" accorde et session presente.
  verifierDroitMock.mockReturnValue(null);
  obtenirSessionMock.mockReturnValue(session);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("PATCH /api/store/modules/[slug]/signalements/[signalementId]", () => {
  it("renvoie 401 quand il n'y a pas de session", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await PATCH(creerRequest({ statut: "resolu" }), params);

    expect(reponse.status).toBe(401);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "modulesSignalements",
      "ecriture",
    );
    // La base n'est pas atteinte.
    expect(dbMock.limit).not.toHaveBeenCalled();
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it("renvoie 403 quand la session est presente mais sans droit", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await PATCH(creerRequest({ statut: "resolu" }), params);

    expect(reponse.status).toBe(403);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "modulesSignalements",
      "ecriture",
    );
    expect(dbMock.limit).not.toHaveBeenCalled();
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it("renvoie 200 et le signalement traite quand le droit est accorde et le signalement trouve", async () => {
    verifierDroitMock.mockReturnValue(null);
    obtenirSessionMock.mockReturnValue(session);
    // Select : le signalement existe ; update : la mise a jour retourne la ligne.
    vi.mocked(dbMock.limit).mockResolvedValueOnce([signalementExistant]);
    vi.mocked(dbMock.returning).mockResolvedValueOnce([signalementTraite]);

    const reponse = await PATCH(creerRequest({ statut: "resolu" }), params);

    expect(reponse.status).toBe(200);
    expect(await reponse.json()).toEqual(signalementTraite);
    expect(dbMock.limit).toHaveBeenCalledTimes(1);
    expect(dbMock.update).toHaveBeenCalledTimes(1);
    // Le signalement est marque comme traite par l'utilisateur de la session.
    expect(dbMock.set).toHaveBeenCalledWith(
      expect.objectContaining({ statut: "resolu", traitePar: USER_ID }),
    );
  });

  it("renvoie 404 quand le signalement est introuvable (DB mockee)", async () => {
    verifierDroitMock.mockReturnValue(null);
    // Aucune ligne correspondante : le tableau est vide.
    vi.mocked(dbMock.limit).mockResolvedValueOnce([]);

    const reponse = await PATCH(creerRequest({ statut: "resolu" }), params);

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toMatchObject({ error: "Introuvable" });
    expect(dbMock.limit).toHaveBeenCalledTimes(1);
    // Pas de mise a jour quand le signalement n'existe pas.
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it("renvoie 401 quand le signalement est trouve mais que la session a disparu", async () => {
    verifierDroitMock.mockReturnValue(null);
    obtenirSessionMock.mockReturnValue(null);
    vi.mocked(dbMock.limit).mockResolvedValueOnce([signalementExistant]);

    const reponse = await PATCH(creerRequest({ statut: "resolu" }), params);

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toMatchObject({ error: "Non authentifié" });
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it("renvoie 400 quand le corps ne valide pas le schema de traitement (statut manquant)", async () => {
    verifierDroitMock.mockReturnValue(null);

    const reponse = await PATCH(creerRequest({}), params);

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(typeof corps.error).toBe("string");
    // La validation precede tout acces a la base.
    expect(dbMock.limit).not.toHaveBeenCalled();
    expect(dbMock.update).not.toHaveBeenCalled();
  });
});
