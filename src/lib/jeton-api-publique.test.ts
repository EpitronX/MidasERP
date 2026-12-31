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

  it("révoque à partir de la forme brute du jeton (alimentation par une route)", () => {
    const { jeton } = signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ]);
    expect(verifierJetonApiPublique(jeton)).not.toBeNull();

    // une route ne dispose que de la chaîne reçue (ex. en-tête Bearer)
    expect(revoquerJetonApiPublique(jeton)).toBe(true);
    expect(nombreRevocations()).toBe(1);
    expect(verifierJetonApiPublique(jeton)).toBeNull();

    // idempotent : révoquer un jeton déjà révoqué reste un succès
    expect(revoquerJetonApiPublique(jeton)).toBe(true);

    // une chaîne forgée ou mal formée ne peut pas grossir la liste
    const [data] = jeton.split(".");
    expect(revoquerJetonApiPublique(`${data}.signature-forgée`)).toBe(false);
    expect(revoquerJetonApiPublique("pas-un-jeton")).toBe(false);
    expect(nombreRevocations()).toBe(1);
  });

  it("borne toute émission à une heure au maximum (TTL)", () => {
    const { jeton, expiresAt } = signerJetonApiPublique(
      "client-id-simule",
      ["evenements:lecture"],
      10 * 60 * 60 * 1000, // demandé : 10 h, appliqué : 1 h
    );
    expect(expiresAt - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000);
    expect(verifierJetonApiPublique(jeton)).not.toBeNull();
  });

  it("n'émet jamais d'expiration non finie (NaN / Infinity)", () => {
    for (const duree of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const { jeton, expiresAt } = signerJetonApiPublique(
        "client-id-simule",
        ["evenements:lecture"],
        duree,
      );
      expect(Number.isFinite(expiresAt)).toBe(true);
      expect(expiresAt - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000);
      expect(verifierJetonApiPublique(jeton)).not.toBeNull();
    }
  });

  it("rejette un jeton signé dont le payload est mal formé (fail-closed)", () => {
    // expiration non finie : JSON.stringify(Infinity) → null
    expect(
      verifierJetonApiPublique(
        signerPayloadBrut({
          clientId: "client-id-simule",
          scopes: ["evenements:lecture"],
          expiresAt: Number.POSITIVE_INFINITY,
        }),
      ),
    ).toBeNull();
    // scopes non tableau (TypeError côté estAutoriseParScope sinon → 500)
    expect(
      verifierJetonApiPublique(
        signerPayloadBrut({
          clientId: "client-id-simule",
          scopes: "evenements:lecture",
          expiresAt: Date.now() + 60_000,
        }),
      ),
    ).toBeNull();
    // jti de type inattendu
    expect(
      verifierJetonApiPublique(
        signerPayloadBrut({
          jti: 42,
          clientId: "client-id-simule",
          scopes: [],
          expiresAt: Date.now() + 60_000,
        }),
      ),
    ).toBeNull();
    // payload qui n'est pas un objet
    expect(
      verifierJetonApiPublique(
        signerPayloadBrut(["pas", "un", "jeton"]),
      ),
    ).toBeNull();
    expect(
      verifierJetonApiPublique(
        signerPayloadBrut("pas-un-jeton" as unknown as object),
      ),
    ).toBeNull();
  });

  it("rejette une chaîne à plus de deux segments (suffixe)", () => {
    const { jeton } = signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ]);
    expect(verifierJetonApiPublique(`${jeton}.suffixe`)).toBeNull();
  });

  it("mode saturé : ne sacrifie jamais une révocation vivante (fail-closed)", () => {
    const expiration = Date.now() + 60_000;
    let inserees = 0;
    for (let i = 0; i < 5000; i++) {
      if (
        revoquerJetonApiPublique({
          jti: `jti-${i}`,
          clientId: "client-id-simule",
          scopes: ["evenements:lecture"],
          expiresAt: expiration,
        })
      ) {
        inserees += 1;
      }
    }
    expect(inserees).toBe(5000);

    // plafond atteint : nouvelle révocation refusée explicitement
    // (échec signalé, jamais une entrée vivante évictée silencieusement)
    expect(
      revoquerJetonApiPublique({
        jti: "jti-hors-plafond",
        clientId: "client-id-simule",
        scopes: ["evenements:lecture"],
        expiresAt: expiration,
      }),
    ).toBe(false);
    expect(nombreRevocations()).toBe(5000);

    // coupure globale : aucun jeton accepté tant que saturé
    const { jeton } = signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ]);
    expect(verifierJetonApiPublique(jeton)).toBeNull();

    // la saturation se résorbe par l'expiration des entrées (aucune
    // éviction) : liste vidée, les jetons valides repassent
    reinitialiserRevocations();
    expect(verifierJetonApiPublique(jeton)).not.toBeNull();
  });
});
