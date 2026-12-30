import {
  createPrivateKey,
  generateKeyPairSync,
  sign as signerEd25519,
} from "crypto";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  nombreRevocations,
  reinitialiserRevocations,
  revoquerJetonApiPublique,
  signerJetonApiPublique,
  verifierJetonApiPublique,
} from "./jeton-api-publique";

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
    const { jeton } = signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ]);
    const verifie = verifierJetonApiPublique(jeton);
    expect(verifie).not.toBeNull();
    expect(verifie?.clientId).toBe("client-id-simule");
    expect(verifie?.scopes).toEqual(["evenements:lecture"]);
  });

  it("rejette un jeton altéré", () => {
    const { jeton } = signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ]);
    const [data] = jeton.split(".");
    expect(verifierJetonApiPublique(`${data}.signature-invalide`)).toBeNull();
  });

  it("rejette des données modifiées après signature", () => {
    const { jeton } = signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ]);
    const [, signature] = jeton.split(".");
    const donneesFalsifiees = Buffer.from(
      JSON.stringify({
        clientId: "autre-client",
        scopes: [],
        expiresAt: Date.now() + 10000,
      }),
    ).toString("base64url");
    expect(
      verifierJetonApiPublique(`${donneesFalsifiees}.${signature}`),
    ).toBeNull();
  });

  it("rejette un jeton mal formé", () => {
    expect(verifierJetonApiPublique("pas-un-jeton")).toBeNull();
  });

  it("rejette un jeton expiré", () => {
    const { jeton } = signerJetonApiPublique(
      "client-id-simule",
      ["evenements:lecture"],
      -1000,
    );
    expect(verifierJetonApiPublique(jeton)).toBeNull();
  });

  it("rejette un jeton signé avec une autre clé", () => {
    const { jeton } = signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ]);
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

// Signe un payload arbitraire avec la clé privée de l'environnement de
// test : sert à fabriquer un jeton qui ne respecte pas le format émis
// par signerJetonApiPublique (ex. sans jti).
function signerPayloadBrut(payload: object): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = signerEd25519(
    null,
    Buffer.from(data),
    createPrivateKey(process.env.API_PUBLIQUE_CLE_PRIVEE!),
  ).toString("base64url");
  return `${data}.${signature}`;
}

describe("liste de révocation des jetons (T-023)", () => {
  beforeEach(() => reinitialiserRevocations());

  it("émet un jeton portant un jti et un exp (expiresAt)", () => {
    const { jeton, expiresAt } = signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ]);
    const verifie = verifierJetonApiPublique(jeton);
    expect(verifie?.jti).toBeTruthy();
    expect(verifie?.expiresAt).toBe(expiresAt);
  });

  it("rejette un jeton révoqué immédiatement", () => {
    const { jeton } = signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ]);
    const verifie = verifierJetonApiPublique(jeton);
    expect(verifie).not.toBeNull();

    expect(revoquerJetonApiPublique(verifie!)).toBe(true);
    expect(nombreRevocations()).toBe(1);
    expect(verifierJetonApiPublique(jeton)).toBeNull();
  });

  it("n'affecte pas les autres jetons du même client", () => {
    const { jeton: jetonRevoque } = signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ]);
    const { jeton: jetonConserve } = signerJetonApiPublique(
      "client-id-simule",
      ["evenements:lecture"],
    );
    revoquerJetonApiPublique(verifierJetonApiPublique(jetonRevoque)!);

    expect(verifierJetonApiPublique(jetonRevoque)).toBeNull();
    expect(verifierJetonApiPublique(jetonConserve)).not.toBeNull();
  });

  it("accepte un jeton sans jti (jeton antérieur au déploiement, comportement documenté)", () => {
    const jetonAncien = signerPayloadBrut({
      clientId: "client-id-simule",
      scopes: ["evenements:lecture"],
      expiresAt: Date.now() + 60_000,
    });
    const verifie = verifierJetonApiPublique(jetonAncien);
    expect(verifie).not.toBeNull();
    expect(verifie?.jti).toBeUndefined();
    // non révocable individuellement : la révocation signale l'échec
    expect(revoquerJetonApiPublique(verifie!)).toBe(false);
    expect(nombreRevocations()).toBe(0);
  });

  it("rejette un jeton expiré, révoqué ou non", () => {
    const { jeton } = signerJetonApiPublique(
      "client-id-simule",
      ["evenements:lecture"],
      -1000,
    );
    expect(
      revoquerJetonApiPublique({
        jti: "jti-deja-expire",
        clientId: "client-id-simule",
        scopes: ["evenements:lecture"],
        expiresAt: Date.now() - 1,
      }),
    ).toBe(false);
    expect(nombreRevocations()).toBe(0);
    expect(verifierJetonApiPublique(jeton)).toBeNull();
  });

  it("purge les révocations expirées (TTL aligné sur exp)", async () => {
    const { jeton } = signerJetonApiPublique(
      "client-id-simule",
      ["evenements:lecture"],
      300,
    );
    revoquerJetonApiPublique(verifierJetonApiPublique(jeton)!);
    expect(nombreRevocations()).toBe(1);

    await new Promise((resolve) => setTimeout(resolve, 400));
    // le jeton est mort : la révocation n'a plus d'objet et disparaît
    expect(nombreRevocations()).toBe(0);
    expect(verifierJetonApiPublique(jeton)).toBeNull();
  });
});
