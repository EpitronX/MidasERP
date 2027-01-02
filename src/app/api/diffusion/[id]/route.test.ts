import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks : aucune connexion Postgres, aucune session reelle ---------------
// File FIFO de resultats : chaque chaine db.select()/db.update() resout la
// valeur suivante, dans l'ordre d'appel de la route (P1-1 : la route charge
// d'abord la ligne de diffusion, puis l'evenement lie pour le scoping RLS,
// puis execute l'UPDATE, puis relit l'evenement et les lignes pour le
// recalcul). Aucun appel reel vers Postgres n'est possible.
const h = vi.hoisted(() => {
  const fileResultats: unknown[] = [];
  function chaineSuivante() {
    const resultat = fileResultats.length > 0 ? fileResultats.shift() : [];
    const promesse = Promise.resolve(resultat);
    const n: Record<string, unknown> = {};
    for (const methode of ["from", "where", "limit", "set", "returning"]) {
      n[methode] = vi.fn(() => n);
    }
    // Rend la chaine thenable : `await ...limit(1)` / `await ...returning()`
    // resout la valeur en tete de file.
    n.then = (onOui: unknown, onNon: unknown) =>
      promesse.then(onOui as never, onNon as never);
    return n;
  }
  return { fileResultats, chaineSuivante };
});

vi.mock("@/db", () => ({
  db: {
    select: vi.fn(() => h.chaineSuivante()),
    update: vi.fn(() => h.chaineSuivante()),
  },
}));

// verifierDroit et obtenirSession sont controles pour simuler presence/absence
// de session et droits, sans faire appel au jeton de session (ni a SESSION_SECRET).
vi.mock("@/lib/autorisation", () => ({
  verifierDroit: vi.fn(),
  obtenirSession: vi.fn(),
}));

// Le recalcul d'avancement et la synchronisation "Communication lancee"
// sortent du perimetre du test (logique testee dans src/lib/diffusion*.test.ts).
vi.mock("@/lib/diffusion", () => ({
  calculerAvancementDiffusion: vi.fn(() => ({ etat: "complet" })),
  synchroniserCommunicationLancee: vi.fn(),
}));

import { db } from "@/db";
import { obtenirSession, verifierDroit } from "@/lib/autorisation";
import { PATCH } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);
const obtenirSessionMock = vi.mocked(obtenirSession);

function construireRequete(corps?: unknown): NextRequest {
  return new NextRequest(
    "http://localhost/api/diffusion/550e8400-e29b-41d4-a716-446655440000",
    {
      method: "PATCH",
      ...(corps !== undefined ? { body: JSON.stringify(corps) } : {}),
    },
  );
}

const params = {
  params: Promise.resolve({ id: "550e8400-e29b-41d4-a716-446655440000" }),
};
const corpsValide = { statut: "fait", url: "https://example.org/comm" };

beforeEach(() => {
  vi.clearAllMocks();
  h.fileResultats.length = 0;
  // Garde-fou : aucun appel accidentel vers Postgres ni vers le secret de session.
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
  // Defaut : administrateur authentifie, droit accorde.
  obtenirSessionMock.mockReturnValue({
    userId: "u1",
    role: "administrateur",
    expiresAt: Date.now() + 100000,
  });
  verifierDroitMock.mockReturnValue(null);
});

describe("PATCH /api/diffusion/[id]", () => {
  it("retourne 401 sans session", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non authentifie" }, { status: 401 }),
    );

    const reponse = await PATCH(construireRequete(corpsValide), params);

    expect(reponse.status).toBe(401);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "evenements",
      "ecriture",
    );
    expect(db.update).not.toHaveBeenCalled();
  });

  it("retourne 403 sans droit d'ecriture", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await PATCH(construireRequete(corpsValide), params);

    expect(reponse.status).toBe(403);
    // Validation ni DB n'atteintes (refus avant).
    expect(db.update).not.toHaveBeenCalled();
  });

  it("retourne 400 { error } sur un corps invalide", async () => {
    const reponse = await PATCH(construireRequete({}), params);

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: expect.any(String) });
    expect(db.update).not.toHaveBeenCalled();
  });

  it("retourne 404 quand la ligne de diffusion est introuvable (DB mockee)", async () => {
    // select().from().where().limit(1) resout un tableau vide (ligne absente).
    const reponse = await PATCH(construireRequete(corpsValide), params);

    expect(reponse.status).toBe(404);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: "Introuvable" });
    expect(db.update).not.toHaveBeenCalled();
  });

  it("retourne 404 IDOR : un gestionnaire hors portefeuille ne modifie pas la checklist", async () => {
    // Session filtrée (gestionnaire) u1 ; la ligne d1 appartient a
    // l'evenement e2, dont le responsable est u2. Miroir de
    // src/app/api/evenements/[id]/route.ts:23-25 : 404 "Introuvable",
    // jamais 403 (pas de revelation d'existence).
    obtenirSessionMock.mockReturnValue({
      userId: "u1",
      role: "gestionnaire",
      expiresAt: Date.now() + 100000,
    });
    h.fileResultats.push(
      [{ evenementId: "e2" }], // ligne de diffusion trouvee
      [{ responsableId: "u2" }], // ... mais evenement d'un autre responsable
    );

    const reponse = await PATCH(construireRequete(corpsValide), params);

    expect(reponse.status).toBe(404);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: "Introuvable" });
    // Verrou du fix : zero ecriture hors perimetre.
    expect(db.update).not.toHaveBeenCalled();
    expect(obtenirSessionMock).toHaveBeenCalled();
  });

  it("retourne 404 IDOR quand la session est absente malgre un droit accorde", async () => {
    // accesAutorise(null, ...) = refus fail-closed (src/lib/rls.ts).
    obtenirSessionMock.mockReturnValue(null);
    h.fileResultats.push(
      [{ evenementId: "e1" }],
      [{ responsableId: "u1" }],
    );

    const reponse = await PATCH(construireRequete(corpsValide), params);

    expect(reponse.status).toBe(404);
    expect(db.update).not.toHaveBeenCalled();
  });

  it("applique le PATCH pour le responsable legitime (200)", async () => {
    // Meme gestionnaire u1, mais l'evenement e1 lui est assigne : scoping
    // autorise (responsableId === session.userId, rls.ts accesAutorise).
    obtenirSessionMock.mockReturnValue({
      userId: "u1",
      role: "gestionnaire",
      expiresAt: Date.now() + 100000,
    });
    h.fileResultats.push(
      [{ evenementId: "e1" }], // 1. ligne de diffusion
      [{ responsableId: "u1" }], // 2. evenement : meme responsable
      [
        // 3. UPDATE ... RETURNING
        { id: "d1", evenementId: "e1", statut: "fait", url: corpsValide.url },
      ],
      [{ date: "2026-05-01" }], // 4. date de l'evenement (recalcul)
      [{ obligatoire: true, statut: "fait" }], // 5. lignes de diffusion
    );

    const reponse = await PATCH(construireRequete(corpsValide), params);

    expect(reponse.status).toBe(200);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ id: "d1", statut: "fait" });
    expect(db.update).toHaveBeenCalledTimes(1);
  });

  it("autorise aussi un evenement sans responsable assigne (responsableId NULL)", async () => {
    // Vue globale : un evenement non repris est modifiable par un role filtre
    // (rls.ts : NULL = pas encore repris, visible par tous les roles filtres).
    obtenirSessionMock.mockReturnValue({
      userId: "u1",
      role: "gestionnaire",
      expiresAt: Date.now() + 100000,
    });
    h.fileResultats.push(
      [{ evenementId: "e3" }],
      [{ responsableId: null }],
      [{ id: "d1", evenementId: "e3", statut: "fait", url: null }],
      [{ date: "2026-06-01" }],
      [],
    );

    const reponse = await PATCH(construireRequete(corpsValide), params);

    expect(reponse.status).toBe(200);
    expect(db.update).toHaveBeenCalledTimes(1);
  });
});
