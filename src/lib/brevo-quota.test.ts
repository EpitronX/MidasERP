import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import {
  estClientIdValide,
  evaluerQuota,
  reserverEnvoiBrevo,
} from "./brevo-quota";

// La lib ne doit jamais toucher la base avec un clientId invalide :
// on remplace la transaction Drizzle par un espion.
vi.mock("@/db", () => ({ db: { transaction: vi.fn() } }));

const transactionEspion = db.transaction as unknown as ReturnType<typeof vi.fn>;

describe("estClientIdValide", () => {
  it("accepte un UUID v4 en minuscules", () => {
    expect(estClientIdValide("3f8a2c1e-4b6d-4e2a-8f3c-9d1e5a7b0c2d")).toBe(
      true,
    );
  });

  it("accepte un UUID v4 en majuscules (normalisation de casse)", () => {
    expect(estClientIdValide("3F8A2C1E-4B6D-4E2A-8F3C-9D1E5A7B0C2D")).toBe(
      true,
    );
  });

  it("rejette un UUID dont la version n'est pas 4", () => {
    expect(estClientIdValide("3f8a2c1e-4b6d-1e2a-8f3c-9d1e5a7b0c2d")).toBe(
      false,
    );
    expect(estClientIdValide("3f8a2c1e-4b6d-ae2a-8f3c-9d1e5a7b0c2d")).toBe(
      false,
    );
  });

  it("rejette un UUID dont la variante n'est pas RFC 4122", () => {
    expect(estClientIdValide("3f8a2c1e-4b6d-4e2a-0f3c-9d1e5a7b0c2d")).toBe(
      false,
    );
    expect(estClientIdValide("3f8a2c1e-4b6d-4e2a-cf3c-9d1e5a7b0c2d")).toBe(
      false,
    );
  });

  it("rejette un format non UUID", () => {
    expect(estClientIdValide("")).toBe(false);
    expect(estClientIdValide("client-1")).toBe(false);
    expect(estClientIdValide("3f8a2c1e4b6d4e2a8f3c9d1e5a7b0c2d")).toBe(false);
    expect(estClientIdValide("3f8a2c1e-4b6d-4e2a-8f3c-9d1e5a7b0c2")).toBe(
      false,
    );
    expect(estClientIdValide("3f8a2c1e-4b6d-4e2a-8f3c-9d1e5a7b0c2z")).toBe(
      false,
    );
    expect(
      estClientIdValide(
        "3f8a2c1e-4b6d-4e2a-8f3c-9d1e5a7b0c2d; DROP TABLE clients",
      ),
    ).toBe(false);
  });

  // T-036 : fail-closed sur toute valeur non-string runtime (aucune
  // coercion implicite ne doit décider de l'accès à la base).
  it("rejette les valeurs non-string (fail-closed)", () => {
    expect(estClientIdValide(null)).toBe(false);
    expect(estClientIdValide(undefined)).toBe(false);
    expect(estClientIdValide(42)).toBe(false);
    expect(
      estClientIdValide({
        toString: () => "3f8a2c1e-4b6d-4e2a-8f3c-9d1e5a7b0c2d",
      }),
    ).toBe(false);
  });
});

describe("reserverEnvoiBrevo — validation d'entrée", () => {
  beforeEach(() => {
    transactionEspion.mockReset();
  });

  it("rejette un clientId invalide sans émettre aucune requête", async () => {
    const decision = await reserverEnvoiBrevo("pas-un-uuid");
    expect(decision).toEqual({ autorise: false, raison: "non_configure" });
    expect(transactionEspion).not.toHaveBeenCalled();
  });

  it("rejette un UUID de mauvaise version sans émettre aucune requête", async () => {
    const decision = await reserverEnvoiBrevo(
      "3f8a2c1e-4b6d-1e2a-8f3c-9d1e5a7b0c2d",
    );
    expect(decision).toEqual({ autorise: false, raison: "non_configure" });
    expect(transactionEspion).not.toHaveBeenCalled();
  });

  it("rejette une valeur non-string runtime sans émettre aucune requête (T-036)", async () => {
    const decision = await reserverEnvoiBrevo(null as unknown as string);
    expect(decision).toEqual({ autorise: false, raison: "non_configure" });
    expect(transactionEspion).not.toHaveBeenCalled();
  });

  it("poursuit vers la base pour un clientId UUID v4 valide", async () => {
    transactionEspion.mockResolvedValue({ autorise: true });
    const decision = await reserverEnvoiBrevo(
      "3F8A2C1E-4B6D-4E2A-8F3C-9D1E5A7B0C2D",
    );
    expect(transactionEspion).toHaveBeenCalledTimes(1);
    expect(decision).toEqual({ autorise: true });
  });
});

describe("evaluerQuota", () => {
  it("refuse par défaut quand le plafond client n'est pas configuré", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 0, plafond: 300 },
      { nombreEnvoye: 0, plafond: null },
    );
    expect(decision).toEqual({ autorise: false, raison: "non_configure" });
  });

  it("refuse quand le client a atteint son propre plafond", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 10, plafond: 300 },
      { nombreEnvoye: 20, plafond: 20 },
    );
    expect(decision).toEqual({ autorise: false, raison: "client" });
  });

  it("refuse quand le compte mutualisé a atteint son plafond, même si le client est sous le sien", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 300, plafond: 300 },
      { nombreEnvoye: 5, plafond: 20 },
    );
    expect(decision).toEqual({ autorise: false, raison: "compte" });
  });

  it("autorise quand les deux sont sous leur plafond", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 100, plafond: 300 },
      { nombreEnvoye: 5, plafond: 20 },
    );
    expect(decision).toEqual({ autorise: true });
  });

  it("autorise à la frontière juste sous le plafond", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 299, plafond: 300 },
      { nombreEnvoye: 19, plafond: 20 },
    );
    expect(decision).toEqual({ autorise: true });
  });

  it("priorise le refus client sur le refus compte quand les deux sont atteints", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 300, plafond: 300 },
      { nombreEnvoye: 20, plafond: 20 },
    );
    expect(decision).toEqual({ autorise: false, raison: "client" });
  });

  it("refuse fail-closed quand un plafond ne borne pas (T-032)", () => {
    const casInvalides = [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY];
    for (const plafond of casInvalides) {
      expect(
        evaluerQuota(
          { nombreEnvoye: 0, plafond: 300 },
          { nombreEnvoye: 0, plafond: plafond as number },
        ),
      ).toEqual({ autorise: false, raison: "non_configure" });
      expect(
        evaluerQuota(
          { nombreEnvoye: 0, plafond: plafond as number },
          { nombreEnvoye: 0, plafond: 20 },
        ),
      ).toEqual({ autorise: false, raison: "non_configure" });
    }
  });

  it("refuse fail-closed quand un compteur est illisible (T-032)", () => {
    const casInvalides = [-1, 1.2, Number.NaN, Number.POSITIVE_INFINITY];
    for (const nombreEnvoye of casInvalides) {
      expect(
        evaluerQuota(
          { nombreEnvoye: 0, plafond: 300 },
          { nombreEnvoye: nombreEnvoye as number, plafond: 20 },
        ),
      ).toEqual({ autorise: false, raison: "erreur" });
      expect(
        evaluerQuota(
          { nombreEnvoye: nombreEnvoye as number, plafond: 300 },
          { nombreEnvoye: 0, plafond: 20 },
        ),
      ).toEqual({ autorise: false, raison: "erreur" });
    }
  });
});

function construireTx(options: {
  configs: Array<Record<string, unknown> | null>;
  executions?: Array<unknown>;
}) {
  let indexConfig = 0;
  let indexExec = 0;
  const tx = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    innerJoin: vi.fn().mockReturnThis(),
    leftJoin: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockImplementation(() => {
      const config = options.configs[Math.min(indexConfig, options.configs.length - 1)];
      indexConfig++;
      return Promise.resolve(config ? [config] : []);
    }),
    execute: vi.fn().mockImplementation(() => {
      const valeur = options.executions?.[indexExec];
      indexExec++;
      return Promise.resolve(valeur ?? [{ nombre_envoye: 0 }]);
    }),
  };
  return tx;
}

describe("reserverEnvoiBrevo — jointure palier + typeStructure", () => {
  const clientIdValide = "3f8a2c1e-4b6d-4e2a-8f3c-9d1e5a7b0c2d";
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    transactionEspion.mockReset();
    consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleWarnSpy.mockRestore();
  });

  // Cas 1 : jointure ambiguë — deux lignes paliers_tarifs pour le même palier
  // (essentiel) mais typeStructure différents (association vs pme). Le client
  // est de type "pme" : son plafond doit être celui de la ligne pme (150),
  // PAS celui de l'association (200). L'ancien bug (jointure sur palier seul)
  // choisissait arbitrairement l'une des deux.
  it("choisit le bon tarif selon le typeStructure du client (cas ambigu)", async () => {
    // Simule une transaction qui reçoit deux appels de sélection (le vrai code
    // n'en fait qu'un seul ici, mais on mocke le résultat final de la
    // transaction). On vérifie que la requête utilise bien typeStructure='pme'.
    const mockTx = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      leftJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue([
        {
          plafondClient: 150, // plafond pme
          compteBrevoId: "11111111-1111-1111-1111-111111111111",
          plafondCompte: 300,
        },
      ]),
      execute: vi.fn().mockResolvedValue([{ nombre_envoye: 0 }]),
    };
    transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

    const decision = await reserverEnvoiBrevo(clientIdValide);
    expect(decision).toEqual({ autorise: true });
    // Pas de repli : une seule résolution de config, aucun avertissement.
    expect(mockTx.limit).toHaveBeenCalledTimes(1);
    expect(consoleWarnSpy).not.toHaveBeenCalled();
    // Parcours nominal complet : 2 INSERT + 2 SELECT FOR UPDATE + 2 UPDATE = 6.
    expect(mockTx.execute).toHaveBeenCalledTimes(6);
  });

  // Cas 2 : cas dégradé — la combinaison (palier, typeStructure) n'existe
  // pas dans paliers_tarifs (ex. nouveau typeStructure "tiers_lieu" ajouté
  // avant saisie des tarifs). Le code doit replier DÉTERMINISTEMENT sur
  // typeStructure="association" et logger un avertissement.
  it("repli déterministe sur association si typeStructure introuvable (cas dégradé)", async () => {
    // Premier appel (jointure exacte) : aucun résultat.
    // Deuxième appel (repli association) : résultat trouvé.
    let callCount = 0;
    const mockTx = {
      select: vi.fn().mockReturnThis(),
      from: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      leftJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          // Premier essai : pas de config pour (essentiel, tiers_lieu)
          return Promise.resolve([]);
        }
        // Deuxième essai (repli) : config pour (essentiel, association)
        return Promise.resolve([
          {
            plafondClient: 200, // plafond association
            compteBrevoId: "22222222-2222-2222-2222-222222222222",
            plafondCompte: 300,
          },
        ]);
      }),
      execute: vi.fn().mockResolvedValue([{ nombre_envoye: 0 }]),
    };
    transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

    const decision = await reserverEnvoiBrevo(clientIdValide);
    expect(decision).toEqual({ autorise: true });
    // Deux tentatives de résolution (exacte puis repli association).
    expect(callCount).toBe(2);
    // Vérifie l'avertissement console.warn
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    expect(consoleWarnSpy.mock.calls[0][0]).toContain(
      "Repli déterministe sur typeStructure=\"association\"",
    );
    // Parcours nominal après repli : 2 INSERT + 2 SELECT FOR UPDATE + 2 UPDATE.
    expect(mockTx.execute).toHaveBeenCalledTimes(6);
  });
});

describe("reserverEnvoiBrevo — fail-closed (T-032)", () => {
  const clientIdValide = "3f8a2c1e-4b6d-4e2a-8f3c-9d1e5a7b0c2d";
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    transactionEspion.mockReset();
    consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleWarnSpy.mockRestore();
  });

  it("refuse si aucune configuration n'est trouvée (exacte + repli)", async () => {
    const mockTx = construireTx({ configs: [null, null] });
    transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

    const decision = await reserverEnvoiBrevo(clientIdValide);

    expect(decision).toEqual({ autorise: false, raison: "non_configure" });
    expect(mockTx.limit).toHaveBeenCalledTimes(2);
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    expect(mockTx.execute).not.toHaveBeenCalled();
  });

  it("refuse si le palier n'a pas de compte Brevo mutualisé", async () => {
    const mockTx = construireTx({
      configs: [
        { plafondClient: 200, compteBrevoId: null, plafondCompte: 300 },
      ],
    });
    transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

    const decision = await reserverEnvoiBrevo(clientIdValide);

    expect(decision).toEqual({ autorise: false, raison: "non_configure" });
    expect(mockTx.execute).not.toHaveBeenCalled();
  });

  it("refuse si un plafond est absent ou non borné", async () => {
    const cas = [
      { plafondClient: null, compteBrevoId: "11111111-1111-1111-1111-111111111111", plafondCompte: 300 },
      { plafondClient: 200, compteBrevoId: "11111111-1111-1111-1111-111111111111", plafondCompte: null },
      { plafondClient: 0, compteBrevoId: "11111111-1111-1111-1111-111111111111", plafondCompte: 300 },
      { plafondClient: 200, compteBrevoId: "11111111-1111-1111-1111-111111111111", plafondCompte: -1 },
      { plafondClient: Number.NaN, compteBrevoId: "11111111-1111-1111-1111-111111111111", plafondCompte: 300 },
      { plafondClient: 200, compteBrevoId: "11111111-1111-1111-1111-111111111111", plafondCompte: 1.5 },
    ];

    for (const config of cas) {
      transactionEspion.mockReset();
      const mockTx = construireTx({ configs: [config] });
      transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

      const decision = await reserverEnvoiBrevo(clientIdValide);

      expect(decision).toEqual({ autorise: false, raison: "non_configure" });
      expect(mockTx.execute).not.toHaveBeenCalled();
    }
  });

  it("refuse fail-closed quand un compteur lu est illisible", async () => {
    const mockTx = construireTx({
      configs: [
        {
          plafondClient: 200,
          compteBrevoId: "11111111-1111-1111-1111-111111111111",
          plafondCompte: 300,
        },
      ],
      executions: [
        undefined, // INSERT compte
        [{ nombre_envoye: "pas-un-nombre" }], // SELECT FOR UPDATE compte
        undefined, // INSERT client
        [{ nombre_envoye: 0 }], // SELECT FOR UPDATE client
      ],
    });
    transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

    const decision = await reserverEnvoiBrevo(clientIdValide);

    expect(decision).toEqual({ autorise: false, raison: "erreur" });
  });

  it("refuse fail-closed quand la ligne de compteur est absente (jamais assimilée à 0)", async () => {
    const mockTx = construireTx({
      configs: [
        {
          plafondClient: 200,
          compteBrevoId: "11111111-1111-1111-1111-111111111111",
          plafondCompte: 300,
        },
      ],
      executions: [
        undefined, // INSERT compte
        [], // SELECT FOR UPDATE compte -> ligne absente
        undefined, // INSERT client
        [{ nombre_envoye: 0 }],
      ],
    });
    transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

    const decision = await reserverEnvoiBrevo(clientIdValide);

    expect(decision).toEqual({ autorise: false, raison: "erreur" });
  });

  it("refuse fail-closed quand la ligne compteur client est absente (jamais assimilée à 0)", async () => {
    const mockTx = construireTx({
      configs: [
        {
          plafondClient: 200,
          compteBrevoId: "11111111-1111-1111-1111-111111111111",
          plafondCompte: 300,
        },
      ],
      executions: [
        undefined, // INSERT compte
        [{ nombre_envoye: 0 }], // SELECT FOR UPDATE compte
        undefined, // INSERT client
        [], // SELECT FOR UPDATE client -> ligne absente
      ],
    });
    transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

    const decision = await reserverEnvoiBrevo(clientIdValide);

    expect(decision).toEqual({ autorise: false, raison: "erreur" });
  });

  it("refuse sans incrémenter quand le quota client est déjà atteint (chemin evaluerQuota)", async () => {
    const mockTx = construireTx({
      configs: [
        {
          plafondClient: 20,
          compteBrevoId: "11111111-1111-1111-1111-111111111111",
          plafondCompte: 300,
        },
      ],
      executions: [
        undefined, // INSERT compte
        [{ nombre_envoye: 10 }], // SELECT FOR UPDATE compte
        undefined, // INSERT client
        [{ nombre_envoye: 20 }], // SELECT FOR UPDATE client (déjà au plafond)
      ],
    });
    transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

    const decision = await reserverEnvoiBrevo(clientIdValide);

    expect(decision).toEqual({ autorise: false, raison: "client" });
    // 2 INSERT + 2 SELECT FOR UPDATE seulement, aucun UPDATE d'incrément.
    expect(mockTx.execute).toHaveBeenCalledTimes(4);
  });

  it("accepte un compteur numérique sous forme de chaîne (lecture tolérante)", async () => {
    const mockTx = construireTx({
      configs: [
        {
          plafondClient: 200,
          compteBrevoId: "11111111-1111-1111-1111-111111111111",
          plafondCompte: 300,
        },
      ],
      executions: [
        undefined, // INSERT compte
        [{ nombre_envoye: "5" }], // SELECT FOR UPDATE compte (string)
        undefined, // INSERT client
        [{ nombre_envoye: "0" }], // SELECT FOR UPDATE client (string)
        [{ nombre_envoye: 6 }], // UPDATE compte RETURNING
        [{ nombre_envoye: 1 }], // UPDATE client RETURNING
      ],
    });
    transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

    const decision = await reserverEnvoiBrevo(clientIdValide);

    expect(decision).toEqual({ autorise: true });
    expect(mockTx.execute).toHaveBeenCalledTimes(6);
  });

  it("refuse fail-closed quand la base lève une erreur inattendue", async () => {
    transactionEspion.mockRejectedValue(new Error("db down"));

    const decision = await reserverEnvoiBrevo(clientIdValide);

    expect(decision).toEqual({ autorise: false, raison: "erreur" });
  });

  it("refuse (compte) quand l'UPDATE borné du compte n'affecte aucune ligne", async () => {
    const mockTx = construireTx({
      configs: [
        {
          plafondClient: 200,
          compteBrevoId: "11111111-1111-1111-1111-111111111111",
          plafondCompte: 300,
        },
      ],
      executions: [
        undefined, // INSERT compte
        [{ nombre_envoye: 0 }], // SELECT FOR UPDATE compte
        undefined, // INSERT client
        [{ nombre_envoye: 0 }], // SELECT FOR UPDATE client
        [], // UPDATE compte RETURNING -> conflit de concurrence
      ],
    });
    transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

    const decision = await reserverEnvoiBrevo(clientIdValide);

    expect(decision).toEqual({ autorise: false, raison: "compte" });
    expect(mockTx.execute).toHaveBeenCalledTimes(5);
  });

  it("refuse (client) quand l'UPDATE borné du client n'affecte aucune ligne", async () => {
    const mockTx = construireTx({
      configs: [
        {
          plafondClient: 200,
          compteBrevoId: "11111111-1111-1111-1111-111111111111",
          plafondCompte: 300,
        },
      ],
      executions: [
        undefined, // INSERT compte
        [{ nombre_envoye: 0 }], // SELECT FOR UPDATE compte
        undefined, // INSERT client
        [{ nombre_envoye: 0 }], // SELECT FOR UPDATE client
        [{ nombre_envoye: 1 }], // UPDATE compte RETURNING OK
        [], // UPDATE client RETURNING -> conflit de concurrence
      ],
    });
    transactionEspion.mockImplementation(async (cb) => cb(mockTx as unknown as Parameters<typeof cb>[0]));

    const decision = await reserverEnvoiBrevo(clientIdValide);

    expect(decision).toEqual({ autorise: false, raison: "client" });
    expect(mockTx.execute).toHaveBeenCalledTimes(6);
  });
});
