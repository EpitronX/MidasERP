import { createHmac } from "crypto";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  creerJetonSession,
  hasherMotDePasse,
  nbRevocationsSessions,
  reinitialiserRevocationsSessions,
  revoquerSession,
  verifierJetonSession,
  verifierMotDePasse,
} from "./auth";

function signerData(data: string): string {
  const signature = createHmac("sha256", process.env.SESSION_SECRET!)
    .update(data)
    .digest("base64url");
  return `${data}.${signature}`;
}

function signerPayload(payload: unknown): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return signerData(data);
}

function signerJetonExpire(userId: string, role: string) {
  return signerPayload({ userId, role, expiresAt: Date.now() - 1000 });
}

beforeAll(() => {
  process.env.SESSION_SECRET = "secret-de-test-pas-pour-la-production";
});

describe("mots de passe", () => {
  it("vérifie un mot de passe correct", () => {
    const hash = hasherMotDePasse("un-mot-de-passe-simule");
    expect(verifierMotDePasse("un-mot-de-passe-simule", hash)).toBe(true);
  });

  it("rejette un mot de passe incorrect", () => {
    const hash = hasherMotDePasse("un-mot-de-passe-simule");
    expect(verifierMotDePasse("autre-chose", hash)).toBe(false);
  });

  it("produit un sel différent à chaque hachage", () => {
    const hash1 = hasherMotDePasse("meme-mot-de-passe");
    const hash2 = hasherMotDePasse("meme-mot-de-passe");
    expect(hash1).not.toBe(hash2);
  });
});

describe("sessions", () => {
  it("crée et vérifie un jeton valide", () => {
    const jeton = creerJetonSession("user-id-simule", "gestionnaire");
    const session = verifierJetonSession(jeton);
    expect(session).not.toBeNull();
    expect(session?.userId).toBe("user-id-simule");
    expect(session?.role).toBe("gestionnaire");
  });

  it("rejette un jeton altéré", () => {
    const jeton = creerJetonSession("user-id-simule", "gestionnaire");
    const [data] = jeton.split(".");
    const falsifie = `${data}.signature-invalide`;
    expect(verifierJetonSession(falsifie)).toBeNull();
  });

  it("rejette un jeton mal formé", () => {
    expect(verifierJetonSession("pas-un-jeton")).toBeNull();
  });

  it("rejette un jeton expiré", () => {
    const jeton = signerJetonExpire("user-id-simule", "gestionnaire");
    expect(verifierJetonSession(jeton)).toBeNull();
  });
});

describe("validation du payload de session (T-007)", () => {
  it("rejette un payload qui n'est pas du JSON valide, sans lever", () => {
    const data = Buffer.from("{pas-du-json").toString("base64url");
    expect(verifierJetonSession(signerData(data))).toBeNull();
  });

  it("rejette un payload sans expiresAt (jeton non expirable)", () => {
    const jeton = signerPayload({ userId: "u1", role: "gestionnaire" });
    expect(verifierJetonSession(jeton)).toBeNull();
  });

  it("rejette un expiresAt non numérique", () => {
    const jeton = signerPayload({
      userId: "u1",
      role: "gestionnaire",
      expiresAt: "demain",
    });
    expect(verifierJetonSession(jeton)).toBeNull();
  });

  it("rejette un rôle hors de l'union des rôles", () => {
    const jeton = signerPayload({
      userId: "u1",
      role: "superadmin",
      expiresAt: Date.now() + 60_000,
    });
    expect(verifierJetonSession(jeton)).toBeNull();
  });

  it("rejette un userId manquant ou non string", () => {
    expect(
      verifierJetonSession(
        signerPayload({ role: "gestionnaire", expiresAt: Date.now() + 60_000 }),
      ),
    ).toBeNull();
    expect(
      verifierJetonSession(
        signerPayload({
          userId: 42,
          role: "gestionnaire",
          expiresAt: Date.now() + 60_000,
        }),
      ),
    ).toBeNull();
  });

  it("rejette un payload qui n'est pas un objet", () => {
    const jeton = signerPayload(["pas", "un", "objet"]);
    expect(verifierJetonSession(jeton)).toBeNull();
  });

  it("accepte les rôles communautaires (contributeur, modérateur)", () => {
    expect(
      verifierJetonSession(creerJetonSession("contrib-1", "contributeur")),
    ).not.toBeNull();
    expect(
      verifierJetonSession(creerJetonSession("contrib-2", "moderateur")),
    ).not.toBeNull();
  });

  it("rejette une chaîne à segments superflus (data.sig.suffixe)", () => {
    const jeton = creerJetonSession("user-suffixe", "gestionnaire");
    expect(verifierJetonSession(`${jeton}.suffixe`)).toBeNull();
    expect(verifierJetonSession(`${jeton}.suffixe.autre`)).toBeNull();
  });
});

describe("stockage de mot de passe malformé (T-007)", () => {
  it("refuse proprement un stockage sans séparateur", () => {
    expect(verifierMotDePasse("essai", "sans-double-point")).toBe(false);
  });

  it("refuse proprement un stockage vide ou incomplet", () => {
    expect(verifierMotDePasse("essai", "")).toBe(false);
    expect(verifierMotDePasse("essai", "sel-seul:")).toBe(false);
    expect(verifierMotDePasse("essai", ":hash-seul")).toBe(false);
  });
});

describe("révocation de session (T-007)", () => {
  afterEach(() => {
    reinitialiserRevocationsSessions();
  });

  it("révoque un jeton valide : il est ensuite refusé", () => {
    const jeton = creerJetonSession("user-revoque-1", "gestionnaire");
    expect(verifierJetonSession(jeton)).not.toBeNull();
    expect(revoquerSession(jeton)).toBe(true);
    expect(verifierJetonSession(jeton)).toBeNull();
    expect(nbRevocationsSessions()).toBe(1);
  });

  it("reste idempotent : révoquer deux fois renvoie true", () => {
    const jeton = creerJetonSession("user-revoque-2", "administrateur");
    expect(revoquerSession(jeton)).toBe(true);
    expect(revoquerSession(jeton)).toBe(true);
    expect(verifierJetonSession(jeton)).toBeNull();
    expect(nbRevocationsSessions()).toBe(1);
  });

  it("n'inscrit rien avec un jeton invalide ou forgé", () => {
    expect(revoquerSession("pas-un-jeton")).toBe(false);
    expect(revoquerSession("")).toBe(false);
    const data = creerJetonSession("user-revoque-3", "gestionnaire").split(
      ".",
    )[0];
    expect(revoquerSession(`${data}.signature-forgée`)).toBe(false);
    expect(nbRevocationsSessions()).toBe(0);
  });

  it("n'affecte pas les autres sessions", () => {
    const jeton = creerJetonSession("user-revoque-4", "gestionnaire");
    const autre = creerJetonSession("user-autre-4", "gestionnaire");
    revoquerSession(jeton);
    expect(verifierJetonSession(autre)).not.toBeNull();
  });

  it("ne révoque pas un jeton déjà expiré", () => {
    expect(revoquerSession(signerJetonExpire("user-revoque-5", "mc"))).toBe(
      false,
    );
    expect(nbRevocationsSessions()).toBe(0);
  });
});
