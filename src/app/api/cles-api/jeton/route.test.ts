import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// --- Mocks (aucune connexion Postgres, aucun crypto réel) -------------------

vi.mock("@/db", () => {
  const d = {
    select: vi.fn(),
    from: vi.fn(),
    where: vi.fn(),
    update: vi.fn(),
    set: vi.fn(),
  };
  const self = d;
  vi.mocked(d.select).mockReturnValue(self);
  vi.mocked(d.from).mockReturnValue(self);
  vi.mocked(d.where).mockReturnValue(self);
  vi.mocked(d.update).mockReturnValue(self);
  vi.mocked(d.set).mockReturnValue(self);
  return { db: d };
});

vi.mock("@/lib/auth", () => ({
  verifierMotDePasse: vi.fn(),
}));

vi.mock("@/lib/jeton-api-publique", () => ({
  signerJetonApiPublique: vi.fn(),
}));

import { db } from "@/db";
import { verifierMotDePasse } from "@/lib/auth";
import { signerJetonApiPublique } from "@/lib/jeton-api-publique";
import { reinitialiserDebit } from "@/lib/limiteur-api-publique";
import { formatSecretValide, POST } from "./route";

const CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000";
// Secret au format attendu : 32 octets encodés en base64url = 43 caractères.
const SECRET_VALIDE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopq";

const dbMock = db as unknown as {
  select: ReturnType<typeof vi.fn>;
  from: ReturnType<typeof vi.fn>;
  where: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
};

function creerRequest(
  corps: unknown,
  ip = "198.51.100.10",
): NextRequest {
  return new NextRequest("http://localhost/api/cles-api/jeton", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof corps === "string" ? corps : JSON.stringify(corps),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  reinitialiserDebit();
  vi.mocked(verifierMotDePasse).mockReturnValue(false);
  vi.mocked(signerJetonApiPublique).mockResolvedValue({
    jeton: "jeton.test",
    expiresAt: Date.now() + 3_600_000,
  } as never);
});

afterEach(() => {
  reinitialiserDebit();
});

describe("formatSecretValide (garde-fou CPU F5-02)", () => {
  it("accepte un secret base64url de 32 octets (43 caractères)", () => {
    expect(formatSecretValide(SECRET_VALIDE)).toBe(true);
    expect(formatSecretValide("abcdEFGH0123_-abcdEFGH0123_-abcdEFGH0123_-a")).toBe(true);
  });

  it("rejette les formats visiblement invalides (longueur/charset)", () => {
    expect(formatSecretValide("")).toBe(false);
    expect(formatSecretValide("court")).toBe(false);
    expect(formatSecretValide("a".repeat(42))).toBe(false);
    expect(formatSecretValide("a".repeat(44))).toBe(false);
    expect(formatSecretValide("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnop!")).toBe(false); // char invalide
    expect(formatSecretValide("ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopq")).toBe(false); // espace
    expect(formatSecretValide("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnop=")).toBe(false); // padding base64
  });
});

describe("POST /api/cles-api/jeton (rate limit + early-fail F5-02)", () => {
  it("renvoie 429 { error } après dépassement du plafond IP (sans toucher la DB)", async () => {
    const ip = "198.51.100.20";
    const corps = { clientId: CLIENT_ID, secret: SECRET_VALIDE };
    // DEFAUT_ECRITURE = 30 requêtes / 60 s : la 31e est refusée.
    for (let i = 0; i < 30; i += 1) {
      // On force un corps invalide pour éviter d'aller en DB tout en consommant le quota IP.
      const r = await POST(creerRequest({ mauvais: true }, ip));
      expect(r.status).toBe(400);
    }

    const refus = await POST(creerRequest(corps, ip));
    expect(refus.status).toBe(429);
    const payload = await refus.json();
    expect(payload).toEqual({ error: "Trop de requêtes, réessayez plus tard" });
    expect(JSON.stringify(payload)).not.toContain(ip);
    // Le refus 429 arrive AVANT lecture/scan DB.
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it("rejette un secret de format invalide en 401 SANS scan DB ni scrypt", async () => {
    const reponse = await POST(
      creerRequest({ clientId: CLIENT_ID, secret: "pas-un-vrai-secret" }),
    );

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Clé invalide ou révoquée" });
    expect(dbMock.select).not.toHaveBeenCalled();
    expect(verifierMotDePasse).not.toHaveBeenCalled();
  });

  it("rejette un secret trop long en 401 SANS scan DB ni scrypt", async () => {
    const reponse = await POST(
      creerRequest({ clientId: CLIENT_ID, secret: "A".repeat(5000) }),
    );

    expect(reponse.status).toBe(401);
    expect(dbMock.select).not.toHaveBeenCalled();
    expect(verifierMotDePasse).not.toHaveBeenCalled();
  });

  it("renvoie 400 { error } quand le corps est invalide (schema)", async () => {
    const reponse = await POST(creerRequest({}));
    expect(reponse.status).toBe(400);
    const corps = await reponse.json();
    expect(corps).toHaveProperty("error");
    expect(typeof corps.error).toBe("string");
  });

  it("pour un secret bien formé mais inconnu, passe au scan DB+scrypt (pas bloqué par le format)", async () => {
    // Aucune clé active en base.
    vi.mocked(dbMock.where).mockResolvedValueOnce([]);

    const reponse = await POST(
      creerRequest({ clientId: CLIENT_ID, secret: SECRET_VALIDE }),
    );

    expect(reponse.status).toBe(401);
    expect(await reponse.json()).toEqual({ error: "Clé invalide ou révoquée" });
    expect(dbMock.select).toHaveBeenCalled();
    // Pas de candidate => verifierMotDePasse jamais appelé, mais le scan DB a bien eu lieu.
  });

  it("compare au scrypt pour un secret bien formé (candidat présent) et refuse si mismatch", async () => {
    vi.mocked(dbMock.where).mockResolvedValueOnce([
      { id: "cle-1", clientId: CLIENT_ID, secretHash: "hash", scopes: ["contacts:lecture"] },
    ]);
    vi.mocked(verifierMotDePasse).mockReturnValueOnce(false);

    const reponse = await POST(
      creerRequest({ clientId: CLIENT_ID, secret: SECRET_VALIDE }),
    );

    expect(reponse.status).toBe(401);
    expect(verifierMotDePasse).toHaveBeenCalledWith(SECRET_VALIDE, "hash");
  });

  it("émet un jeton quand le secret bien formé correspond", async () => {
    vi.mocked(dbMock.where)
      .mockResolvedValueOnce([
        { id: "cle-1", clientId: CLIENT_ID, secretHash: "hash", scopes: ["contacts:lecture"] },
      ])
      // update().set().where() (mise à jour derniereUtilisation)
      .mockResolvedValueOnce(undefined);
    vi.mocked(verifierMotDePasse).mockReturnValueOnce(true);

    const reponse = await POST(
      creerRequest({ clientId: CLIENT_ID, secret: SECRET_VALIDE }),
    );

    expect(reponse.status).toBe(200);
    const corps = await reponse.json();
    expect(corps).toMatchObject({
      jeton: "jeton.test",
      scopes: ["contacts:lecture"],
    });
    expect(corps).toHaveProperty("expiresAt");
    expect(signerJetonApiPublique).toHaveBeenCalledWith(
      CLIENT_ID,
      ["contacts:lecture"],
      "cle-1",
    );
  });

  it("applique aussi un plafond par clientId (IPs distinctes, même clientId)", async () => {
    // 30 IPs différentes, même clientId, secret bien formé mais inconnu.
    for (let i = 0; i < 30; i += 1) {
      vi.mocked(dbMock.where).mockResolvedValueOnce([]);
      const r = await POST(
        creerRequest(
          { clientId: CLIENT_ID, secret: SECRET_VALIDE },
          `198.51.100.${i + 1}`,
        ),
      );
      expect(r.status).toBe(401);
    }

    // 31e : bloqué par le compteur clientId (nouvelle IP) avant scan DB.
    const appelsAvant = vi.mocked(dbMock.select).mock.calls.length;
    const refus = await POST(
      creerRequest({ clientId: CLIENT_ID, secret: SECRET_VALIDE }, "198.51.100.200"),
    );
    expect(refus.status).toBe(429);
    expect(await refus.json()).toEqual({
      error: "Trop de requêtes, réessayez plus tard",
    });
    expect(vi.mocked(dbMock.select).mock.calls.length).toBe(appelsAvant);
  });
});
