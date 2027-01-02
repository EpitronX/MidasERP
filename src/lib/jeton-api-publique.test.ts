import {
  createPrivateKey,
  generateKeyPairSync,
  sign as signerEd25519,
} from "crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  revoquerJetonApiPublique,
  revoquerJetonsParCleId,
  signerJetonApiPublique,
  verifierJetonApiPublique,
} from "./jeton-api-publique";

// Mock de la base de données pour les tests - chaîne thenable style projet
function creerChaine(resultat: unknown[] = []) {
  const promesse = Promise.resolve(resultat);
  const chaine: Record<string, unknown> = {};
  for (const methode of ["from", "where", "limit", "set", "returning", "values", "onConflictDoNothing"]) {
    chaine[methode] = vi.fn(() => chaine);
  }
  chaine.then = (onOui: unknown, onNon: unknown) =>
    promesse.then(onOui as never, onNon as never);
  return chaine;
}

const chaineInsert = creerChaine();
const chaineSelect = creerChaine();
const chaineDelete = creerChaine();
const mockExecute = vi.fn().mockResolvedValue(undefined);
const mockDbInsert = vi.fn(() => chaineInsert);
const mockDbSelect = vi.fn(() => chaineSelect);
const mockDbDelete = vi.fn(() => chaineDelete);

vi.mock("@/db", () => ({
  db: {
    insert: mockDbInsert,
    select: mockDbSelect,
    delete: mockDbDelete,
    execute: mockExecute,
  },
  jetonsEmis: {},
  jetonsRevokes: {},
}));

vi.mock("drizzle-orm", () => ({
  eq: vi.fn((col, val) => ({ col, val })),
}));

// Import après mock pour accéder à la fonction de reset
interface JetonApiPubliqueModule {
  signerJetonApiPublique: typeof signerJetonApiPublique;
  verifierJetonApiPublique: typeof verifierJetonApiPublique;
  revoquerJetonApiPublique: typeof revoquerJetonApiPublique;
  revoquerJetonsParCleId: typeof revoquerJetonsParCleId;
  __resetEnvironnementRegistrePourTests: () => void;
}
let jetonApiPubliqueModule: JetonApiPubliqueModule;
beforeAll(async () => {
  jetonApiPubliqueModule = (await import("./jeton-api-publique")) as JetonApiPubliqueModule;
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  process.env.API_PUBLIQUE_CLE_PRIVEE = privateKey
    .export({ type: "pkcs8", format: "pem" })
    .toString();
  process.env.API_PUBLIQUE_CLE_PUBLIQUE = publicKey
    .export({ type: "spki", format: "pem" })
    .toString();
});

function resetMocks() {
  vi.clearAllMocks();
  // Re-créer les chaînes pour éviter la pollution entre tests
  Object.assign(chaineInsert, creerChaine());
  Object.assign(chaineSelect, creerChaine());
  Object.assign(chaineDelete, creerChaine());
  mockExecute.mockResolvedValue(undefined);
  mockDbInsert.mockReturnValue(chaineInsert);
  mockDbSelect.mockReturnValue(chaineSelect);
  mockDbDelete.mockReturnValue(chaineDelete);
  jetonApiPubliqueModule.__resetEnvironnementRegistrePourTests();
}

// Helper pour mocker le résultat d'un select().from().where().limit()
function mockSelectLimit(resultat: unknown[]) {
  const nouvelleChaine = creerChaine(resultat);
  Object.assign(chaineSelect, nouvelleChaine);
  mockDbSelect.mockReturnValue(nouvelleChaine);
}

// Helper pour mocker le résultat d'un insert().values().onConflictDoNothing()
function mockInsertOnConflict() {
  const nouvelleChaine = creerChaine();
  Object.assign(chaineInsert, nouvelleChaine);
  mockDbInsert.mockReturnValue(nouvelleChaine);
}

// Helper pour simuler "pas sur le registre" (execute rejette)
async function mockPasSurRegistre() {
  mockExecute.mockRejectedValueOnce(new Error("Table not found"));
  jetonApiPubliqueModule.__resetEnvironnementRegistrePourTests();
}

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

describe("jeton de l'API publique", () => {
  beforeEach(() => {
    resetMocks();
    mockInsertOnConflict(); // pour la persistance du jti émis
  });

  it("crée et vérifie un jeton valide", async () => {
    mockSelectLimit([]); // pas de révocation trouvée
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], undefined);
    const verifie = await jetonApiPubliqueModule.verifierJetonApiPublique(jeton);
    expect(verifie).not.toBeNull();
    expect(verifie?.clientId).toBe("client-id-simule");
    expect(verifie?.scopes).toEqual(["evenements:lecture"]);
    expect(verifie?.jti).toBeTruthy();
    expect(verifie?.cleId).toBeUndefined();
  });

  it("crée et vérifie un jeton avec cleId", async () => {
    mockSelectLimit([]);
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], "cle-id-test");
    const verifie = await jetonApiPubliqueModule.verifierJetonApiPublique(jeton);
    expect(verifie).not.toBeNull();
    expect(verifie?.cleId).toBe("cle-id-test");
  });

  it("rejette un jeton altéré", async () => {
    mockSelectLimit([]);
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], undefined);
    const [data] = jeton.split(".");
    expect(await jetonApiPubliqueModule.verifierJetonApiPublique(`${data}.signature-invalide`)).toBeNull();
  });

  it("rejette des données modifiées après signature", async () => {
    mockSelectLimit([]);
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], undefined);
    const [, signature] = jeton.split(".");
    const donneesFalsifiees = Buffer.from(
      JSON.stringify({
        clientId: "autre-client",
        scopes: [],
        expiresAt: Date.now() + 10000,
      }),
    ).toString("base64url");
    expect(
      await jetonApiPubliqueModule.verifierJetonApiPublique(`${donneesFalsifiees}.${signature}`),
    ).toBeNull();
  });

  it("rejette un jeton mal formé", async () => {
    mockSelectLimit([]);
    expect(await jetonApiPubliqueModule.verifierJetonApiPublique("pas-un-jeton")).toBeNull();
  });

  it("rejette un jeton expiré", async () => {
    mockSelectLimit([]);
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique(
      "client-id-simule",
      ["evenements:lecture"],
      undefined,
      -1000,
    );
    expect(await jetonApiPubliqueModule.verifierJetonApiPublique(jeton)).toBeNull();
  });

  it("rejette un jeton signé avec une autre clé", async () => {
    mockSelectLimit([]);
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], undefined);
    const clePubliqueOriginale = process.env.API_PUBLIQUE_CLE_PUBLIQUE;
    const { publicKey: autrePublique } = generateKeyPairSync("ed25519");
    process.env.API_PUBLIQUE_CLE_PUBLIQUE = autrePublique
      .export({ type: "spki", format: "pem" })
      .toString();
    try {
      expect(await jetonApiPubliqueModule.verifierJetonApiPublique(jeton)).toBeNull();
    } finally {
      process.env.API_PUBLIQUE_CLE_PUBLIQUE = clePubliqueOriginale;
    }
  });
});

describe("liste de révocation des jetons (T-023) - côté registre", () => {
  beforeEach(() => {
    resetMocks();
    mockInsertOnConflict(); // pour la persistance du jti émis
  });

  it("émet un jeton portant un jti, un cleId optionnel et un exp (expiresAt)", async () => {
    mockSelectLimit([]);
    const { jeton, expiresAt } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], "cle-id-test");
    const verifie = await jetonApiPubliqueModule.verifierJetonApiPublique(jeton);
    expect(verifie?.jti).toBeTruthy();
    expect(verifie?.cleId).toBe("cle-id-test");
    expect(verifie?.expiresAt).toBe(expiresAt);
  });

  it("rejette un jeton révoqué immédiatement (côté registre)", async () => {
    mockInsertOnConflict(); // pour l'insertion du jti émis
    mockSelectLimit([]); // vérification initiale : pas de révocation
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], "cle-id-test");
    const verifie = await jetonApiPubliqueModule.verifierJetonApiPublique(jeton);
    expect(verifie).not.toBeNull();

    // revoquerJetonApiPublique : insert dans jetons_revokes
    mockInsertOnConflict();
    expect(await jetonApiPubliqueModule.revoquerJetonApiPublique(verifie!)).toBe(true);

    // Vérification après révocation : select trouve le jti révoqué
    mockSelectLimit([{ jti: verifie!.jti }]);
    expect(await jetonApiPubliqueModule.verifierJetonApiPublique(jeton)).toBeNull();
  });

  it("n'affecte pas les autres jetons du même client", async () => {
    mockInsertOnConflict();
    mockSelectLimit([]);
    const { jeton: jetonRevoque } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], "cle-id-1");
    const { jeton: jetonConserve } = await jetonApiPubliqueModule.signerJetonApiPublique(
      "client-id-simule",
      ["evenements:lecture"],
      "cle-id-2",
    );
    const verifieRevoque = await jetonApiPubliqueModule.verifierJetonApiPublique(jetonRevoque);
    const verifieConserve = await jetonApiPubliqueModule.verifierJetonApiPublique(jetonConserve);
    expect(verifieRevoque).not.toBeNull();
    expect(verifieConserve).not.toBeNull();

    // Révocation du premier jeton
    mockInsertOnConflict();
    expect(await jetonApiPubliqueModule.revoquerJetonApiPublique(verifieRevoque!)).toBe(true);

    // Vérification jeton révoqué : select trouve le jti
    mockSelectLimit([{ jti: verifieRevoque!.jti }]);
    expect(await jetonApiPubliqueModule.verifierJetonApiPublique(jetonRevoque)).toBeNull();

    // Vérification jeton conservé : select ne trouve rien
    mockSelectLimit([]);
    expect(await jetonApiPubliqueModule.verifierJetonApiPublique(jetonConserve)).not.toBeNull();
  });

  it("accepte un jeton sans jti (jeton antérieur au déploiement, comportement documenté)", async () => {
    mockSelectLimit([]);
    const jetonAncien = signerPayloadBrut({
      clientId: "client-id-simule",
      scopes: ["evenements:lecture"],
      expiresAt: Date.now() + 60_000,
    });
    const verifie = await jetonApiPubliqueModule.verifierJetonApiPublique(jetonAncien);
    expect(verifie).not.toBeNull();
    expect(verifie?.jti).toBeUndefined();
    // non révocable individuellement : la révocation signale l'échec
    expect(await jetonApiPubliqueModule.revoquerJetonApiPublique(verifie!)).toBe(false);
  });

  it("rejette un jeton expiré, révoqué ou non", async () => {
    mockSelectLimit([]);
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique(
      "client-id-simule",
      ["evenements:lecture"],
      undefined,
      -1000,
    );
    expect(
      await jetonApiPubliqueModule.revoquerJetonApiPublique({
        jti: "jti-deja-expire",
        clientId: "client-id-simule",
        scopes: ["evenements:lecture"],
        expiresAt: Date.now() - 1,
      }),
    ).toBe(false);
    expect(await jetonApiPubliqueModule.verifierJetonApiPublique(jeton)).toBeNull();
  });

  it("révoque à partir de la forme brute du jeton (alimentation par une route)", async () => {
    mockInsertOnConflict();
    mockSelectLimit([]);
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], "cle-id-test");
    expect(await jetonApiPubliqueModule.verifierJetonApiPublique(jeton)).not.toBeNull();

    const verifie = await jetonApiPubliqueModule.verifierJetonApiPublique(jeton);
    mockInsertOnConflict();

    // une route ne dispose que de la chaîne reçue (ex. en-tête Bearer)
    expect(await jetonApiPubliqueModule.revoquerJetonApiPublique(jeton)).toBe(true);

    // Après révocation, vérification rejette
    mockSelectLimit([{ jti: verifie!.jti }]);
    expect(await jetonApiPubliqueModule.verifierJetonApiPublique(jeton)).toBeNull();

    // idempotent : révoquer un jeton déjà révoqué reste un succès
    mockInsertOnConflict();
    expect(await jetonApiPubliqueModule.revoquerJetonApiPublique(jeton)).toBe(true);

    // une chaîne forgée ou mal formée ne peut pas grossir la liste
    const [data] = jeton.split(".");
    expect(await jetonApiPubliqueModule.revoquerJetonApiPublique(`${data}.signature-forgée`)).toBe(false);
    expect(await jetonApiPubliqueModule.revoquerJetonApiPublique("pas-un-jeton")).toBe(false);
  });

  it("borne toute émission à une heure au maximum (TTL)", async () => {
    mockInsertOnConflict();
    mockSelectLimit([]);
    const { jeton, expiresAt } = await jetonApiPubliqueModule.signerJetonApiPublique(
      "client-id-simule",
      ["evenements:lecture"],
      undefined,
      10 * 60 * 60 * 1000, // demandé : 10 h, appliqué : 1 h
    );
    expect(expiresAt - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000);
    expect(await jetonApiPubliqueModule.verifierJetonApiPublique(jeton)).not.toBeNull();
  });

  it("n'émet jamais d'expiration non finie (NaN / Infinity)", async () => {
    mockInsertOnConflict();
    mockSelectLimit([]);
    for (const duree of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const { jeton, expiresAt } = await jetonApiPubliqueModule.signerJetonApiPublique(
        "client-id-simule",
        ["evenements:lecture"],
        undefined,
        duree,
      );
      expect(Number.isFinite(expiresAt)).toBe(true);
      expect(expiresAt - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000);
      expect(await jetonApiPubliqueModule.verifierJetonApiPublique(jeton)).not.toBeNull();
    }
  });

  it("rejette un jeton signé dont le payload est mal formé (fail-closed)", async () => {
    mockSelectLimit([]);
    // expiration non finie : JSON.stringify(Infinity) → null
    expect(
      await jetonApiPubliqueModule.verifierJetonApiPublique(
        signerPayloadBrut({
          clientId: "client-id-simule",
          scopes: ["evenements:lecture"],
          expiresAt: Number.POSITIVE_INFINITY,
        }),
      ),
    ).toBeNull();
    // scopes non tableau (TypeError côté estAutoriseParScope sinon → 500)
    expect(
      await jetonApiPubliqueModule.verifierJetonApiPublique(
        signerPayloadBrut({
          clientId: "client-id-simule",
          scopes: "evenements:lecture",
          expiresAt: Date.now() + 60_000,
        }),
      ),
    ).toBeNull();
    // jti de type inattendu
    expect(
      await jetonApiPubliqueModule.verifierJetonApiPublique(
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
      await jetonApiPubliqueModule.verifierJetonApiPublique(
        signerPayloadBrut(["pas", "un", "jeton"]),
      ),
    ).toBeNull();
    expect(
      await jetonApiPubliqueModule.verifierJetonApiPublique(
        signerPayloadBrut("pas-un-jeton" as unknown as object),
      ),
    ).toBeNull();
  });

  it("rejette une chaîne à plus de deux segments (suffixe)", async () => {
    mockInsertOnConflict();
    mockSelectLimit([]);
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], undefined);
    expect(await jetonApiPubliqueModule.verifierJetonApiPublique(`${jeton}.suffixe`)).toBeNull();
  });

  it("revoquerJetonsParCleId révoque les jetons actifs d'une clé", async () => {
    // Mock séquentiel pour les différents appels select :
    // 1. select sur jetons_emis pour récupérer les jti de la clé
    // 2. select sur jetons_emis pour vérifier expiration du jti-1
    // 3. select sur jetons_emis pour vérifier expiration du jti-2
    const chaine1 = creerChaine([{ jti: "jti-1" }, { jti: "jti-2" }]);
    const chaine2 = creerChaine([{ expiresAt: new Date(Date.now() + 60_000) }]);
    const chaine3 = creerChaine([{ expiresAt: new Date(Date.now() + 60_000) }]);
    mockDbSelect
      .mockReturnValueOnce(chaine1)
      .mockReturnValueOnce(chaine2)
      .mockReturnValueOnce(chaine3);

    // Mock pour les insert dans jetons_revokes (deux appels)
    const chaineInsert1 = creerChaine();
    const chaineInsert2 = creerChaine();
    mockDbInsert
      .mockReturnValueOnce(chaineInsert1)
      .mockReturnValueOnce(chaineInsert2);

    const nb = await jetonApiPubliqueModule.revoquerJetonsParCleId("cle-id-test");
    expect(nb).toBe(2);
    expect(mockDbInsert).toHaveBeenCalledTimes(2);
  });
});

describe("liste de révocation des jetons (T-023) - côté conteneur client (fail-open)", () => {
  beforeEach(async () => {
    await mockPasSurRegistre();
  });

  it("accepte un jeton valide sans vérifier la révocation par jti (fail-open)", async () => {
    // Pas de mock select nécessaire car estSurRegistre retourne false
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], "cle-id-test");
    const verifie = await jetonApiPubliqueModule.verifierJetonApiPublique(jeton);
    expect(verifie).not.toBeNull();
    expect(verifie?.cleId).toBe("cle-id-test");
  });

  it("revoquerJetonApiPublique retourne false hors registre", async () => {
    const { jeton } = await jetonApiPubliqueModule.signerJetonApiPublique("client-id-simule", [
      "evenements:lecture",
    ], "cle-id-test");
    const verifie = await jetonApiPubliqueModule.verifierJetonApiPublique(jeton);
    expect(await jetonApiPubliqueModule.revoquerJetonApiPublique(verifie!)).toBe(false);
  });

  it("revoquerJetonsParCleId retourne 0 hors registre", async () => {
    const nb = await jetonApiPubliqueModule.revoquerJetonsParCleId("cle-id-test");
    expect(nb).toBe(0);
  });
});