import { generateKeyPairSync, sign as signerCrypto, constants } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { verifierWebhookUniversign } from "./universign-webhook";

function construireJeton(corps: string, kid: string, clePrivee: ReturnType<typeof generateKeyPairSync>["privateKey"]) {
  const entete = Buffer.from(JSON.stringify({ alg: "PS256", kid })).toString("base64url");
  const corpsEncode = Buffer.from(corps, "utf8").toString("base64url");
  const donneesSignees = Buffer.from(`${entete}.${corpsEncode}`);
  const signature = signerCrypto("sha256", donneesSignees, {
    key: clePrivee,
    padding: constants.RSA_PKCS1_PSS_PADDING,
    saltLength: 32,
  });
  return `${entete}..${signature.toString("base64url")}`;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("verifierWebhookUniversign", () => {
  it("refuse une requête sans en-tête", async () => {
    expect(await verifierWebhookUniversign("{}", null)).toBe(false);
  });

  it("refuse un en-tête malformé", async () => {
    expect(await verifierWebhookUniversign("{}", "pasunjws")).toBe(false);
  });

  it("accepte une signature valide contre le JWKS", async () => {
    const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jwkPublique = publicKey.export({ format: "jwk" }) as { n: string; e: string };
    const kid = "cle_1";
    const corps = JSON.stringify({ type: "transaction.lifecycle.completed" });
    const jeton = construireJeton(corps, kid, privateKey);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ keys: [{ kty: "RSA", kid, n: jwkPublique.n, e: jwkPublique.e }] }),
      }),
    );

    expect(await verifierWebhookUniversign(corps, jeton)).toBe(true);
  });

  it("refuse une signature dont le corps a été modifié", async () => {
    const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const jwkPublique = publicKey.export({ format: "jwk" }) as { n: string; e: string };
    const kid = "cle_1";
    const corpsOriginal = JSON.stringify({ type: "transaction.lifecycle.completed" });
    const jeton = construireJeton(corpsOriginal, kid, privateKey);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ keys: [{ kty: "RSA", kid, n: jwkPublique.n, e: jwkPublique.e }] }),
      }),
    );

    expect(await verifierWebhookUniversign('{"type":"falsifie"}', jeton)).toBe(false);
  });

  it("refuse quand le kid est introuvable dans le JWKS", async () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const corps = "{}";
    const jeton = construireJeton(corps, "kid_absent", privateKey);

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ keys: [] }) }));

    await expect(verifierWebhookUniversign(corps, jeton)).rejects.toThrow(
      "Clé JWKS introuvable pour kid=kid_absent",
    );
  });
});
