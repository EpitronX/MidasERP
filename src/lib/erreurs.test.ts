import { afterEach, describe, expect, it, vi } from "vitest";

// --- Mocks : aucune connexion Postgres -------------------------------------
// Les lignes transmises à db.insert sont capturées pour vérifier ce qui serait
// réellement écrit en base (aucun appel vers Postgres, aucun DATABASE_URL).
// vi.hoisted permet de créer les mocks avant que vi.mock ne soit remonté en
// haut du fichier par Vitest (sinon ReferenceError en zone morte temporelle).
const mocks = vi.hoisted(() => {
  const lignes: unknown[] = [];
  return {
    lignes,
    db: {
      insert: vi.fn(() => ({
        values: (ligne: unknown) => {
          lignes.push(ligne);
          return Promise.resolve();
        },
      })),
    },
  };
});

vi.mock("@/db", () => ({ db: mocks.db }));

// enregistrerErreurServeur lit la session via src/lib/auth : stub minimal
// (pas de DB, pas de HMAC) pour tester uniquement le masquage de la pile.
vi.mock("@/lib/auth", () => ({ verifierJetonSession: () => null }));

import {
  enregistrerErreur,
  enregistrerErreurServeur,
  extraireJetonSession,
  masquerSecrets,
  serialiserErreur,
} from "./erreurs";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("extraireJetonSession", () => {
  it("extrait le jeton depuis un en-tête cookie avec plusieurs cookies", () => {
    expect(extraireJetonSession("autre=1; session=abc.def; encore=2")).toBe(
      "abc.def",
    );
  });

  it("décode les caractères encodés", () => {
    expect(extraireJetonSession("session=abc%2Edef")).toBe("abc.def");
  });

  it("retourne null si aucun cookie session", () => {
    expect(extraireJetonSession("autre=1")).toBeNull();
  });

  it("retourne null si l'en-tête est absent", () => {
    expect(extraireJetonSession(undefined)).toBeNull();
    expect(extraireJetonSession(null)).toBeNull();
  });

  it("prend le premier en-tête si un tableau est fourni", () => {
    expect(extraireJetonSession(["session=premier", "session=second"])).toBe(
      "premier",
    );
  });
});

describe("serialiserErreur", () => {
  const erreur = new Error("Échec de la connexion à la base");

  it("n'expose jamais la pile en production (T-033)", () => {
    vi.stubEnv("NODE_ENV", "production");

    const serialise = serialiserErreur(erreur);

    expect(serialise.error).toBe("Échec de la connexion à la base");
    expect(serialise.pile).toBeUndefined();
    expect(Object.keys(serialise)).not.toContain("pile");
    expect(JSON.stringify(serialise)).not.toContain("erreurs.ts");
    expect(JSON.stringify(serialise)).not.toContain(" at ");
  });

  it("conserve la pile explicitement en développement", () => {
    vi.stubEnv("NODE_ENV", "development");

    const serialise = serialiserErreur(erreur);

    expect(serialise.error).toBe("Échec de la connexion à la base");
    expect(serialise.pile).toBe(erreur.stack);
  });

  it("conserve la pile en test (environnement Vitest)", () => {
    vi.stubEnv("NODE_ENV", "test");

    expect(serialiserErreur(erreur).pile).toBe(erreur.stack);
  });

  it("masque les secrets dans le message, y compris en production", () => {
    vi.stubEnv("NODE_ENV", "production");

    const serialise = serialiserErreur(
      new Error(
        "connexion refusée : postgresql://admin:super-secret@db:5432/app",
      ),
    );

    expect(serialise.error).not.toContain("super-secret");
    expect(serialise.error).toContain("[masqué]");
    expect(serialise.pile).toBeUndefined();
  });

  it("gère une valeur qui n'est pas une instance d'Error", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(serialiserErreur("échec brut")).toEqual({ error: "échec brut" });
    expect(serialiserErreur(null)).toEqual({ error: "Erreur" });
  });
});

describe("masquerSecrets", () => {
  it("masque un mot de passe fourni sous forme clé=valeur", () => {
    expect(masquerSecrets("login admin password=hunter2 refusé")).toBe(
      "login admin password=[masqué] refusé",
    );
  });

  it("masque les identifiants contenus dans une URL", () => {
    expect(
      masquerSecrets("URL invalide postgres://midas:mon-mot-de-passe@db/app"),
    ).toBe("URL invalide postgres://midas:[masqué]@db/app");
  });

  it("masque un jeton Bearer et un JWT", () => {
    expect(
      masquerSecrets(
        "401 avec Authorization: Bearer abcdefghijklmnopqrstuvwxyz",
      ),
    ).not.toContain("abcdefghijklmnopqrstuvwxyz");

    expect(
      masquerSecrets(
        "jeton eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJVadQssw5c accepté",
      ),
    ).not.toContain("SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJVadQssw5c");
  });

  it("ne touche pas à un message d'erreur ordinaire", () => {
    const message =
      "Contrainte FK violée sur evenements (table « evenements »)";
    expect(masquerSecrets(message)).toBe(message);
  });
});

// Point d'application réel du masquage (T-033) : la ligne écrite en base est
// celle exposée ensuite par GET /api/erreurs et /erreurs (rôle "editeur").
describe("enregistrerErreur (pile masquée en production)", () => {
  afterEach(() => {
    mocks.lignes.length = 0;
  });

  it("n'écrit aucune pile en production, même signalée par le client", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await enregistrerErreur({
      type: "client",
      message: "erreur JS",
      pile: "Error: erreur JS\n    at Object.<anonymous> (C:\\app\\src\\index.ts:1:1)",
    });

    expect(mocks.lignes).toHaveLength(1);
    const ligne = mocks.lignes[0] as { message: string; pile: string | null };
    expect(ligne.pile).toBeNull();
    expect(ligne.message).toBe("erreur JS");
  });

  it("conserve la pile en développement pour le debug", async () => {
    vi.stubEnv("NODE_ENV", "development");

    await enregistrerErreur({
      type: "client",
      message: "erreur JS",
      pile: "Error: erreur JS\n    at boucle (src/app.ts:12:5)",
    });

    const ligne = mocks.lignes[0] as { pile: string | null };
    expect(ligne.pile).toBe(
      "Error: erreur JS\n    at boucle (src/app.ts:12:5)",
    );
  });

  it("nettoie les secrets du message avant l'insertion", async () => {
    vi.stubEnv("NODE_ENV", "development");

    await enregistrerErreur({
      type: "serveur",
      message: "connexion refusée password=mon-secret",
    });

    const ligne = mocks.lignes[0] as { message: string; pile: string | null };
    expect(ligne.message).toBe("connexion refusée password=[masqué]");
    expect(ligne.pile).toBeNull();
  });
});

// 3ᵉ point d'entrée (T-037) : la capture serveur (src/instrumentation.ts,
// onRequestError) passe par enregistrerErreurServeur → serialiserErreur →
// enregistrerErreur. Vérifie que la pile d'appel d'une erreur serveur n'est
// jamais écrite en base en production.
describe("enregistrerErreurServeur (pile masquée en production)", () => {
  afterEach(() => {
    mocks.lignes.length = 0;
  });

  it("n'écrit aucune pile en production", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await enregistrerErreurServeur(new Error("échec interne"), {
      path: "/api/exemple",
      method: "GET",
    });

    expect(mocks.lignes).toHaveLength(1);
    const ligne = mocks.lignes[0] as {
      message: string;
      pile: string | null;
      route: string | null;
    };
    expect(ligne.pile).toBeNull();
    expect(ligne.message).toBe("échec interne");
    expect(ligne.route).toBe("/api/exemple");
  });

  it("conserve la pile en développement pour le diagnostic", async () => {
    vi.stubEnv("NODE_ENV", "development");

    await enregistrerErreurServeur(new Error("échec interne"), {});

    const ligne = mocks.lignes[0] as { pile: string | null };
    expect(ligne.pile).toContain(" at ");
  });
});
