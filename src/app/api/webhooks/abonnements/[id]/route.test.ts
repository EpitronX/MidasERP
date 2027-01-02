import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Stubs d'environnement : aucun secret ni connexion Postgres requis -------
vi.stubEnv(
  "DATABASE_URL",
  "postgres://midaserp:changeme@localhost:5432/midaserp",
);
vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");

// --- Mocks : base fictive, HMAC de session et journal d'audit ---------------
// Le RBAC reste RÉEL (MATRICE de src/lib/autorisation.ts, table
// webhooksAbonnements réservée à l'administrateur) : seul le
// verifierJetonSession HMAC de src/lib/auth.ts est remplacé, afin que les
// tests 401/403 exercent vraiment la matrice deny-by-default. Le journal
// d'audit est mocké (collaborateur) mais on asserte qu'il reçoit LE MÊME tx
// que db.transaction : c'est exactement l'invariant "UPDATE + audit dans la
// même transaction" que l'audit 2026-031 (P2-1) doit garantir.
const mocks = vi.hoisted(() => ({
  verifierJetonSession: vi.fn(),
  select: vi.fn(),
  update: vi.fn(),
  insert: vi.fn(),
  delete: vi.fn(),
  transaction: vi.fn(),
  consignerAudit: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  verifierJetonSession: mocks.verifierJetonSession,
}));
vi.mock("@/db", () => ({
  db: {
    select: mocks.select,
    update: mocks.update,
    insert: mocks.insert,
    delete: mocks.delete,
    transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/audit", () => ({
  consignerAudit: mocks.consignerAudit,
}));

import { DELETE, PATCH } from "./route";

// --- Helpers -----------------------------------------------------------------
const ABON_ID = "11111111-1111-4111-8111-111111111111";

// File FIFO de résultats : chaque chaine select/update/delete resout la
// valeur suivante, dans l'ordre d'appel de la route.
type MethodesChaine = {
  from: () => Chaine;
  where: () => Chaine;
  limit: () => Chaine;
  set: () => Chaine;
  returning: () => Chaine;
  values: () => Chaine;
};
type Chaine = Promise<unknown> & MethodesChaine;

const fileResultats: unknown[] = [];

function chaineSuivante(): Chaine {
  const resultat = fileResultats.length > 0 ? fileResultats.shift() : [];
  const promesse = Promise.resolve(resultat) as Chaine;
  promesse.from = vi.fn(() => promesse);
  promesse.where = vi.fn(() => promesse);
  promesse.limit = vi.fn(() => promesse);
  promesse.set = vi.fn(() => promesse);
  promesse.returning = vi.fn(() => promesse);
  promesse.values = vi.fn(() => promesse);
  return promesse;
}

// Compteurs d'appels sur le tx partagé de la transaction en cours.
const appelsTx = { select: 0, update: 0, delete: 0 };
const txEspion = {
  select: () => {
    appelsTx.select += 1;
    return chaineSuivante();
  },
  update: () => {
    appelsTx.update += 1;
    return chaineSuivante();
  },
  insert: () => chaineSuivante(),
  delete: () => {
    appelsTx.delete += 1;
    return chaineSuivante();
  },
};

// Requête réelle (NextRequest) : cookie de session optionnel, corps optionnel
// — le corps est lu par lireCorps (lecture par tronçons, jamais request.json()).
function creerRequete(
  options: { session?: boolean; corps?: string } = {},
): NextRequest {
  const entetes: Record<string, string> = {};
  if (options.session !== false) {
    entetes.cookie = "session=jeton-de-session-valide";
  }
  return new NextRequest("http://localhost/api/webhooks/abonnements", {
    method: "PATCH",
    ...(options.corps !== undefined ? { body: options.corps } : {}),
    headers: entetes,
  });
}

function creerParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

// Session valide retournée par le verifierJetonSession stubbé (le rôle est
// ensuite arbitré par la MATRICE réelle).
function definirSession(role: string) {
  mocks.verifierJetonSession.mockReturnValue({
    userId: "99999999-9999-4999-8999-999999999999",
    role,
    expiresAt: Date.now() + 3_600_000,
  });
}

const SECRET = "secretultraconfidentiel";

// Ligne telle que la SELECT de la route la renvoie (le secret existe en base).
function abonnement(overrides: Record<string, unknown> = {}) {
  return {
    id: ABON_ID,
    url: "https://client.exemple/hook",
    evenements: ["evenements.cree"],
    secret: SECRET,
    actif: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

// Charge utile transmise à consignerAudit (3e argument).
function auditAppele() {
  expect(mocks.consignerAudit).toHaveBeenCalledTimes(1);
  return mocks.consignerAudit.mock.calls[0][2] as Record<string, unknown>;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv(
    "DATABASE_URL",
    "postgres://midaserp:changeme@localhost:5432/midaserp",
  );
  vi.stubEnv("SESSION_SECRET", "cle-de-test-pour-les-unitaires");
  fileResultats.length = 0;
  appelsTx.select = 0;
  appelsTx.update = 0;
  appelsTx.delete = 0;
  // La transaction rejoue la fonction sur un tx partageant les mêmes mocks :
  // select/update/delete de la route s'inscrivent sur mocks.* et sur
  // appelsTx, comme dans la route réelle.
  mocks.transaction.mockImplementation(
    async (fonction: (tx: typeof txEspion) => Promise<unknown>) =>
      fonction(txEspion),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("PATCH /api/webhooks/abonnements/[id]", () => {
  // --- RBAC (MATRICE réelle) -------------------------------------------------
  it("retourne 401 sans session", async () => {
    const reponse = await PATCH(creerRequete({ session: false }), creerParams(ABON_ID));

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifié" });
    // Aucune lecture de base ni de corps avant l'arbitrage RBAC.
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 403 pour un rôle sans droit webhooksAbonnements:ecriture", async () => {
    // Rôle "gestionnaire" : absent de la MATRICE sur webhooksAbonnements
    // (réservée à l'administrateur) → refus deny-by-default.
    definirSession("gestionnaire");

    const reponse = await PATCH(creerRequete({ corps: '{"actif":false}' }), creerParams(ABON_ID));

    expect(reponse.status).toBe(403);
    expect(await reponse.json()).toEqual({ error: "Non autorisé" });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.select).not.toHaveBeenCalled();
  });

  // --- Garde sur l'id d'URL (P3-2) ------------------------------------------
  it("retourne 404 sur un id non-UUID sans interroger la base", async () => {
    // Un id malformé ferait planter le cast uuid de la clause WHERE (500) :
    // 404 "Introuvable", identique à la ligne absente (pas d'oracle).
    definirSession("administrateur");

    const reponse = await PATCH(
      creerRequete({ corps: '{"actif":false}' }),
      creerParams("pas-un-uuid"),
    );

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Introuvable" });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.select).not.toHaveBeenCalled();
  });

  // --- Lecture de corps bornée (P3-1) ---------------------------------------
  it("retourne 400 sur un corps vide (aucun champ à modifier)", async () => {
    definirSession("administrateur");

    const reponse = await PATCH(creerRequete({ corps: "{}" }), creerParams(ABON_ID));

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "Aucun champ a modifier" });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 400 sur un corps JSON malformé (jamais de 500)", async () => {
    definirSession("administrateur");

    const reponse = await PATCH(
      creerRequete({ corps: "{pas-json" }),
      creerParams(ABON_ID),
    );

    expect(reponse.status).toBe(400);
    expect(await reponse.json()).toEqual({ error: "Corps JSON invalide" });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("retourne 400 sur un champ invalide (url non-URL)", async () => {
    definirSession("administrateur");

    const reponse = await PATCH(
      creerRequete({ corps: '{"url":"pas-une-url"}' }),
      creerParams(ABON_ID),
    );

    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps.error).toMatch(/URL invalide/);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("retourne 413 sur un corps supérieur à 64 Ko (borne avant parse)", async () => {
    definirSession("administrateur");
    const tropGros = JSON.stringify({ url: `https://x.ex/${"a".repeat(70_000)}` });

    const reponse = await PATCH(
      creerRequete({ corps: tropGros }),
      creerParams(ABON_ID),
    );

    expect(reponse.status).toBe(413);
    expect(await reponse.json()).toEqual({ error: "Corps trop volumineux" });
    // Jamais de parse d'un corps au-delà de la borne.
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.select).not.toHaveBeenCalled();
  });

  // --- Échec métier ----------------------------------------------------------
  it("retourne 404 si l'abonnement est introuvable (0 ligne)", async () => {
    definirSession("administrateur");
    fileResultats.push([]);

    const reponse = await PATCH(
      creerRequete({ corps: '{"actif":false}' }),
      creerParams(ABON_ID),
    );

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Introuvable" });
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    // Ni écriture ni audit si la ligne n'existe pas.
    expect(appelsTx.update).toBe(0);
    expect(mocks.consignerAudit).not.toHaveBeenCalled();
  });

  // --- Chemin succès (P2-1) --------------------------------------------------
  it("met à jour, journalise l'audit dans la même transaction et n'expose jamais le secret", async () => {
    definirSession("administrateur");
    // 1. lecture de la ligne (avant), 2. UPDATE ... RETURNING (après).
    // L'insert d'audit est mocké (consignerAudit).
    fileResultats.push([abonnement()], [abonnement({ actif: false })]);

    const reponse = await PATCH(
      creerRequete({ corps: '{"actif":false}' }),
      creerParams(ABON_ID),
    );

    expect(reponse.status).toBe(200);
    const corps = await reponse.json();
    expect(corps).toMatchObject({ id: ABON_ID, url: "https://client.exemple/hook", actif: false });
    // Le secret ne quitte jamais le serveur (sansSecret).
    expect(corps).not.toHaveProperty("secret");

    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(appelsTx.select).toBe(1);
    expect(appelsTx.update).toBe(1);
    // UPDATE + audit dans LA MÊME transaction (même tx).
    expect(mocks.consignerAudit.mock.calls[0][0]).toBe(txEspion);
    expect(auditAppele()).toEqual(
      expect.objectContaining({
        action: "modification",
        table: "webhooksAbonnements",
        entiteId: ABON_ID,
        avant: expect.objectContaining({ id: ABON_ID, secret: SECRET }),
        apres: expect.objectContaining({ id: ABON_ID, actif: false }),
      }),
    );
  });
});

describe("DELETE /api/webhooks/abonnements/[id]", () => {
  it("retourne 401 sans session", async () => {
    const reponse = await DELETE(creerRequete({ session: false }), creerParams(ABON_ID));

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Non authentifié" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("retourne 404 sur un id non-UUID sans interroger la base", async () => {
    definirSession("administrateur");

    const reponse = await DELETE(creerRequete(), creerParams("pas-un-uuid"));

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Introuvable" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("retourne 404 si l'abonnement est absent (0 ligne), sans audit", async () => {
    definirSession("administrateur");
    fileResultats.push([]);

    const reponse = await DELETE(creerRequete(), creerParams(ABON_ID));

    expect(reponse.status).toBe(404);
    expect(await reponse.json()).toEqual({ error: "Introuvable" });
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    // Ni suppression ni ligne d'audit sur une ligne inexistante.
    expect(appelsTx.delete).toBe(0);
    expect(mocks.consignerAudit).not.toHaveBeenCalled();
  });
});
