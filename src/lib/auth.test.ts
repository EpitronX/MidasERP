import { createHmac } from "crypto";
import { describe, it, expect, beforeAll } from "vitest";
import {
  hasherMotDePasse,
  verifierMotDePasse,
  creerJetonSession,
  verifierJetonSession,
} from "./auth";

function signerJetonExpire(userId: string, role: string) {
  const payload = { userId, role, expiresAt: Date.now() - 1000 };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", process.env.SESSION_SECRET!)
    .update(data)
    .digest("base64url");
  return `${data}.${signature}`;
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
