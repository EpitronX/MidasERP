import { describe, it, expect } from "vitest";
import {
  importSoldeContactSchema,
  importSoldeMaterielSchema,
  importSoldeOuvertureRequestSchema,
  importSoldeTresorerieSchema,
  parametresEntiteSchema,
  tauxChangeSchema,
  tauxTvaSchema,
} from "./validation";

describe("parametresEntiteSchema (Setup Wizard)", () => {
  it("accepte une entité minimale (nom seul)", () => {
    expect(parametresEntiteSchema.safeParse({ nom: "MIDAS" }).success).toBe(true);
  });

  it("refuse un nom vide", () => {
    expect(parametresEntiteSchema.safeParse({ nom: "" }).success).toBe(false);
  });
});

describe("tauxTvaSchema", () => {
  it("accepte un taux standard", () => {
    expect(tauxTvaSchema.safeParse({ libelle: "Taux normal", taux: 20 }).success).toBe(true);
  });

  it("refuse un taux hors plage", () => {
    expect(tauxTvaSchema.safeParse({ libelle: "Invalide", taux: 150 }).success).toBe(false);
  });
});

describe("tauxChangeSchema (D3 : multi-devises)", () => {
  it("accepte un taux positif à une date donnée", () => {
    expect(
      tauxChangeSchema.safeParse({ deviseCode: "USD", taux: 0.92, dateEffet: "2026-01-01" })
        .success,
    ).toBe(true);
  });

  it("refuse un taux négatif ou nul", () => {
    expect(
      tauxChangeSchema.safeParse({ deviseCode: "USD", taux: 0, dateEffet: "2026-01-01" }).success,
    ).toBe(false);
  });

  it("refuse un code devise qui n'est pas ISO (3 lettres)", () => {
    expect(
      tauxChangeSchema.safeParse({ deviseCode: "US", taux: 1, dateEffet: "2026-01-01" }).success,
    ).toBe(false);
  });
});

describe("Reprise de soldes d'ouverture", () => {
  it("valide une ligne contact minimale", () => {
    expect(importSoldeContactSchema.safeParse({ nom: "Sponsor SARL" }).success).toBe(true);
  });

  it("valide une ligne matériel", () => {
    expect(
      importSoldeMaterielSchema.safeParse({ nom: "Vidéoprojecteur", etat: "bon" }).success,
    ).toBe(true);
  });

  it("valide une ligne de trésorerie d'ouverture, montant négatif accepté", () => {
    expect(
      importSoldeTresorerieSchema.safeParse({ date: "2026-01-01", montant: -150.5 }).success,
    ).toBe(true);
  });

  it("refuse une requête avec plus de 5000 lignes", () => {
    const lignes = Array.from({ length: 5001 }, () => ({ nom: "x" }));
    expect(
      importSoldeOuvertureRequestSchema.safeParse({ type: "contacts", dryRun: true, lignes })
        .success,
    ).toBe(false);
  });

  it("accepte une requête d'aperçu (dryRun) valide", () => {
    expect(
      importSoldeOuvertureRequestSchema.safeParse({
        type: "materiel",
        dryRun: true,
        lignes: [{ nom: "Sono" }],
      }).success,
    ).toBe(true);
  });
});
