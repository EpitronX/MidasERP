import { generateKeyPairSync } from "crypto";
import { describe, it, expect, beforeAll } from "vitest";
import { signerJetonApiPublique, verifierJetonApiPublique } from "./jeton-api-publique";

beforeAll(() => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  process.env.API_PUBLIQUE_CLE_PRIVEE = privateKey
    .export({ type: "pkcs8", format: "pem" })
    .toString();
  process.env.API_PUBLIQUE_CLE_PUBLIQUE = publicKey
    .export({ type: "spki", format: "pem" })
    .toString();
});

describe("jeton de l'API publique", () => {
  it("crée et vérifie un jeton valide", () => {
    const { jeton } = signerJetonApiPublique("client-id-simule", ["evenements:lecture"]);
    const verifie = verifierJetonApiPublique(jeton);
    expect(verifie).not.toBeNull();
    expect(verifie?.clientId).toBe("client-id-simule");
    expect(verifie?.scopes).toEqual(["evenements:lecture"]);
  });

  it("rejette un jeton altéré", () => {
    const { jeton } = signerJetonApiPublique("client-id-simule", ["evenements:lecture"]);
    const [data] = jeton.split(".");
    expect(verifierJetonApiPublique(`${data}.signature-invalide`)).toBeNull();
  });

  it("rejette des données modifiées après signature", () => {
    const { jeton } = signerJetonApiPublique("client-id-simule", ["evenements:lecture"]);
    const [, signature] = jeton.split(".");
    const donneesFalsifiees = Buffer.from(
      JSON.stringify({ clientId: "autre-client", scopes: [], expiresAt: Date.now() + 10000 }),
    ).toString("base64url");
    expect(verifierJetonApiPublique(`${donneesFalsifiees}.${signature}`)).toBeNull();
  });

  it("rejette un jeton mal formé", () => {
    expect(verifierJetonApiPublique("pas-un-jeton")).toBeNull();
  });

  it("rejette un jeton expiré", () => {
    const { jeton } = signerJetonApiPublique("client-id-simule", ["evenements:lecture"], -1000);
    expect(verifierJetonApiPublique(jeton)).toBeNull();
  });

  it("rejette un jeton signé avec une autre clé", () => {
    const { jeton } = signerJetonApiPublique("client-id-simule", ["evenements:lecture"]);
    const clePubliqueOriginale = process.env.API_PUBLIQUE_CLE_PUBLIQUE;
    const { publicKey: autrePublique } = generateKeyPairSync("ed25519");
    process.env.API_PUBLIQUE_CLE_PUBLIQUE = autrePublique
      .export({ type: "spki", format: "pem" })
      .toString();
    try {
      expect(verifierJetonApiPublique(jeton)).toBeNull();
    } finally {
      process.env.API_PUBLIQUE_CLE_PUBLIQUE = clePubliqueOriginale;
    }
  });
});
