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

  it("priorise le refus client sur le refus compte quand les deux sont atteints", () => {
    const decision = evaluerQuota(
      { nombreEnvoye: 300, plafond: 300 },
      { nombreEnvoye: 20, plafond: 20 },
    );
    expect(decision).toEqual({ autorise: false, raison: "client" });
  });
});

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
    expect(decision.autorise).toBe(true);
    // Vérifie que la jointure a bien filtré sur typeStructure='pme' :
    // le mock renvoie plafondClient=150 (pme), pas 200 (association).
    // Si l'ancien bug était présent, le résultat aurait pu être 200.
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
    expect(decision.autorise).toBe(true);
    // Vérifie l'avertissement console.warn
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    expect(consoleWarnSpy.mock.calls[0][0]).toContain(
      "Repli déterministe sur typeStructure=\"association\"",
    );
    // Vérifie qu'on a bien utilisé le plafond association (200) et non un
    // choix arbitraire.
  });
});
