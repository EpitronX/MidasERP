import {
  constants,
  generateKeyPairSync,
  sign as signerCrypto,
} from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  reinitialiserCacheJwks,
  verifierWebhookUniversign,
} from "./universign-webhook";

function construireJeton(
  corps: string,
  kid: string,
  clePrivee: ReturnType<typeof generateKeyPairSync>["privateKey"],
) {
  const entete = Buffer.from(JSON.stringify({ alg: "PS256", kid })).toString(
    "base64url",
  );
  const corpsEncode = Buffer.from(corps, "utf8").toString("base64url");
  const donneesSignees = Buffer.from(`${entete}.${corpsEncode}`);
  const signature = signerCrypto("sha256", donneesSignees, {
    key: clePrivee,
    padding: constants.RSA_PKCS1_PSS_PADDING,
    saltLength: 32,
  });
  return `${entete}..${signature.toString("base64url")}`;
}

// Réponse JWKS simulée : le lib lit content-length puis text() (bornage
// P1-C13) avant de parser — le stub fournit les deux, longueur non déclarée
// par défaut (null = en-tête absent, cas le plus courant).
function reponseJwks(keys: unknown[], longueurDeclaree: string | null = null) {
  return {
    ok: true,
    headers: {
      get: (nom: string) =>
        nom === "content-length" ? longueurDeclaree : null,
    },
    text: async () => JSON.stringify({ keys }),
  };
}

// Paire de clés RSA unique par test : le cache JWKS du lib est partagé
// entre les tests du fichier, d'où la réinitialisation systématique.
function genererCle() {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const jwkPublique = publicKey.export({ format: "jwk" }) as {
    n: string;
    e: string;
  };
  return { jwkPublique, privateKey };
}

beforeEach(() => {
  reinitialiserCacheJwks();
});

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
    const { jwkPublique, privateKey } = genererCle();
    const kid = "cle_1";
    const corps = JSON.stringify({ type: "transaction.lifecycle.completed" });
    const jeton = construireJeton(corps, kid, privateKey);

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          reponseJwks([
            { kty: "RSA", kid, n: jwkPublique.n, e: jwkPublique.e },
          ]),
        ),
    );

    expect(await verifierWebhookUniversign(corps, jeton)).toBe(true);
  });

  it("refuse une signature dont le corps a été modifié", async () => {
    const { jwkPublique, privateKey } = genererCle();
    const kid = "cle_1";
    const corpsOriginal = JSON.stringify({
      type: "transaction.lifecycle.completed",
    });
    const jeton = construireJeton(corpsOriginal, kid, privateKey);

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          reponseJwks([
            { kty: "RSA", kid, n: jwkPublique.n, e: jwkPublique.e },
          ]),
        ),
    );

    expect(await verifierWebhookUniversign('{"type":"falsifie"}', jeton)).toBe(
      false,
    );
  });

  it("refuse quand le kid est introuvable dans le JWKS", async () => {
    const { privateKey } = genererCle();
    const corps = "{}";
    const jeton = construireJeton(corps, "kid_absent", privateKey);

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reponseJwks([])));

    await expect(verifierWebhookUniversign(corps, jeton)).rejects.toThrow(
      "Clé JWKS introuvable pour kid=kid_absent",
    );
  });

  // --- P1-C13 : bornure et cache de l'appel sortant --------------------------

  it("borne l'appel JWKS par AbortSignal.timeout et masque l'erreur d'origine", async () => {
    const { privateKey } = genererCle();
    const corps = "{}";
    const jeton = construireJeton(corps, "cle_1", privateKey);

    // Timeout simulé : undici lève une AbortError/TimeoutError que le lib
    // doit convertir en message générique (aucune fuite de détail).
    const fetchSpy = vi.fn().mockRejectedValue(
      Object.assign(new Error("The operation was aborted due to timeout"), {
        name: "TimeoutError",
      }),
    );
    vi.stubGlobal("fetch", fetchSpy);

    await expect(verifierWebhookUniversign(corps, jeton)).rejects.toThrow(
      "Récupération des clés JWKS Universign impossible (délai dépassé ou réseau)",
    );
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toMatch(/\/webhooks\/jwks\.json$/);
    // Le timeout est porté par un signal d'abort, pas par un simple délai
    // côté appelant : la connexion sortante est bien annulable.
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it("met le JWKS en cache : un seul appel réseau pour deux vérifications", async () => {
    const { jwkPublique, privateKey } = genererCle();
    const kid = "cle_1";
    const corps = JSON.stringify({ type: "transaction.lifecycle.completed" });
    const jeton = construireJeton(corps, kid, privateKey);

    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        reponseJwks([{ kty: "RSA", kid, n: jwkPublique.n, e: jwkPublique.e }]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    expect(await verifierWebhookUniversign(corps, jeton)).toBe(true);
    expect(await verifierWebhookUniversign(corps, jeton)).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("refuse un kid inconnu sans re-fetch quand le cache est chaud", async () => {
    const { jwkPublique, privateKey } = genererCle();
    const corps = "{}";
    const jetonConnu = construireJeton(corps, "cle_1", privateKey);
    const jetonInconnu = construireJeton(corps, "kid_absent", privateKey);

    const fetchSpy = vi
      .fn()
      .mockResolvedValue(
        reponseJwks([
          { kty: "RSA", kid: "cle_1", n: jwkPublique.n, e: jwkPublique.e },
        ]),
      );
    vi.stubGlobal("fetch", fetchSpy);

    expect(await verifierWebhookUniversign(corps, jetonConnu)).toBe(true);
    await expect(
      verifierWebhookUniversign(corps, jetonInconnu),
    ).rejects.toThrow("Clé JWKS introuvable pour kid=kid_absent");
    // Le kid inconnu n'ouvre aucune nouvelle requête sortante : c'est tout
    // l'objet du cache différé (anti-amplification sur chemin public).
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("refuse un JWKS déclaré trop volumineux avant de le lire", async () => {
    const { privateKey } = genererCle();
    const corps = "{}";
    const jeton = construireJeton(corps, "cle_1", privateKey);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(reponseJwks([], String(1024 * 1024))),
    );

    await expect(verifierWebhookUniversign(corps, jeton)).rejects.toThrow(
      "Document JWKS Universign trop volumineux",
    );
  });
});
