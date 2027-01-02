import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks : aucune connexion Postgres, aucune session reelle ---------------
// File FIFO de resultats : chaque chaine db.select()/tx.select()/tx.update()
// resout la valeur suivante, dans l'ordre d'appel de la route. PATCH passe par
// modifierAvecAudit (src/lib/ecriture-auditee.ts) qui travaille DANS
// db.transaction : lecture de la ligne sur tx, puis UPDATE ... RETURNING sur
// tx, puis l'insert de la ligne d'audit (consignerAudit, src/lib/audit.ts)
// sur le meme tx. Aucun appel reel vers Postgres n'est possible.
const h = vi.hoisted(() => {
  const fileResultats: unknown[] = [];
  // Compteurs d'appels sur le tx de la transaction en cours : permettent
  // d'asserter qu'aucune ecriture n'a lieu (409) ou qu'elle a bien eu lieu
  // (200), db.update n'etant jamais touchee par modifierAvecAudit.
  const appelsTx = { select: 0, update: 0, insert: 0 };
  function chaineSuivante() {
    const resultat = fileResultats.length > 0 ? fileResultats.shift() : [];
    const promesse = Promise.resolve(resultat);
    const n: Record<string, unknown> = {};
    for (const methode of ["from", "where", "limit", "set", "returning", "values"]) {
      n[methode] = vi.fn(() => n);
    }
    // Rend la chaine thenable : `await ...limit(1)` / `await ...returning()`
    // resout la valeur en tete de file.
    n.then = (onOui: unknown, onNon: unknown) =>
      promesse.then(onOui as never, onNon as never);
    return n;
  }
  function transaction(fonction: (tx: unknown) => unknown) {
    const tx = {
      select: () => {
        appelsTx.select += 1;
        return chaineSuivante();
      },
      update: () => {
        appelsTx.update += 1;
        return chaineSuivante();
      },
      insert: () => {
        appelsTx.insert += 1;
        return chaineSuivante();
      },
    };
    return fonction(tx);
  }
  return { fileResultats, chaineSuivante, transaction, appelsTx };
});

vi.mock("@/db", () => ({
  db: {
    select: vi.fn(() => h.chaineSuivante()),
    update: vi.fn(() => h.chaineSuivante()),
    insert: vi.fn(() => h.chaineSuivante()),
    transaction: vi.fn(h.transaction),
  },
}));

// verifierDroit, obtenirSession et obtenirJetonApiPublique sont controles pour
// simuler presence/absence de session et droits, sans faire appel au jeton de
// session (ni a SESSION_SECRET). obtenirSession/obtenirJetonApiPublique sont
// appeles par consignerAudit pendant l'ecriture auditee (src/lib/audit.ts).
vi.mock("@/lib/autorisation", () => ({
  verifierDroit: vi.fn(),
  obtenirSession: vi.fn(),
  obtenirJetonApiPublique: vi.fn().mockResolvedValue(null),
}));

import { db } from "@/db";
import {
  obtenirJetonApiPublique,
  obtenirSession,
  verifierDroit,
} from "@/lib/autorisation";
import { PATCH } from "./route";

const verifierDroitMock = vi.mocked(verifierDroit);
const obtenirSessionMock = vi.mocked(obtenirSession);
const obtenirJetonApiPubliqueMock = vi.mocked(obtenirJetonApiPublique);

function construireRequete(corps?: unknown): NextRequest {
  return new NextRequest("http://localhost/api/materiel/m1", {
    method: "PATCH",
    ...(corps !== undefined ? { body: JSON.stringify(corps) } : {}),
  });
}

const params = {
  params: Promise.resolve({ id: "550e8400-e29b-41d4-a716-446655440000" }),
};
const ligneEnBase = { id: "m1", nom: "Scie circulaire", etat: "bon", version: 1 };

beforeEach(() => {
  vi.clearAllMocks();
  h.fileResultats.length = 0;
  h.appelsTx.select = 0;
  h.appelsTx.update = 0;
  h.appelsTx.insert = 0;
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
  obtenirJetonApiPubliqueMock.mockResolvedValue(null);
  verifierDroitMock.mockReturnValue(null);
});

describe("PATCH /api/materiel/[id]", () => {
  it("retourne 403 sans droit d'ecriture", async () => {
    verifierDroitMock.mockReturnValue(
      NextResponse.json({ error: "Non autorise" }, { status: 403 }),
    );

    const reponse = await PATCH(
      construireRequete({ nom: "Scie circulaire", version: 1 }),
      params,
    );

    expect(reponse.status).toBe(403);
    expect(verifierDroitMock).toHaveBeenCalledWith(
      expect.anything(),
      "materiel",
      "ecriture",
    );
    // Validation ni DB n'atteintes (refus avant).
    expect(db.transaction).not.toHaveBeenCalled();
    expect(h.appelsTx.select).toBe(0);
  });

  it("retourne 400 avec un message en francais quand le champ version est absent", async () => {
    const reponse = await PATCH(construireRequete({ nom: "Scie circulaire" }), params);

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toMatchObject({
      error: "Le champ version est requis (verrouillage optimiste).",
    });
    // Aucune lecture ni ecriture : le refus a lieu avant la DB.
    expect(db.transaction).not.toHaveBeenCalled();
    expect(h.appelsTx.select).toBe(0);
    expect(h.appelsTx.update).toBe(0);
  });

  it("retourne 404 quand le materiel est introuvable (DB mockee)", async () => {
    // tx.select().from().where().limit(1) resout un tableau vide (ligne absente).
    h.fileResultats.push([]);

    const reponse = await PATCH(
      construireRequete({ nom: "Scie circulaire", version: 1 }),
      params,
    );

    expect(reponse.status).toBe(404);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ error: "Introuvable" });
    expect(h.appelsTx.update).toBe(0);
  });

  it("retourne 409 quand la version envoyee ne correspond plus a celle en base", async () => {
    // Ligne relue avec version 3 alors que le client envoie version 1 :
    // edition concurrente detectee par modifierAvecAudit.
    h.fileResultats.push([{ ...ligneEnBase, version: 3 }]);

    const reponse = await PATCH(
      construireRequete({ nom: "Scie circulaire", version: 1 }),
      params,
    );

    expect(reponse.status).toBe(409);
    const corps = await reponse.json();
    expect(corps).toMatchObject({
      error:
        "Cette fiche a été modifiée entre-temps par quelqu'un d'autre. Rechargez-la avant de réessayer.",
      actuel: expect.objectContaining({ id: "m1", version: 3 }),
    });
    // Jamais d'ecriture ecrasee ni d'audit sur conflit de version.
    expect(h.appelsTx.update).toBe(0);
    expect(h.appelsTx.insert).toBe(0);
  });

  it("retourne 200 avec la ligne mise a jour quand la version correspond", async () => {
    // 1. lecture de la ligne (version 1, conforme), 2. UPDATE ... RETURNING
    // (version incrementee a 2). L'insert d'audit consomme la file vide.
    h.fileResultats.push([ligneEnBase], [{ ...ligneEnBase, version: 2 }]);

    const reponse = await PATCH(
      construireRequete({ nom: "Scie circulaire", version: 1 }),
      params,
    );

    expect(reponse.status).toBe(200);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ id: "m1", nom: "Scie circulaire", version: 2 });
    // Ecriture + audit dans UNE transaction (meme tx), une seule fois.
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(h.appelsTx.select).toBe(1);
    expect(h.appelsTx.update).toBe(1);
    expect(h.appelsTx.insert).toBe(1);
  });
});
