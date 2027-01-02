import { describe, it, expect } from "vitest";
import {
  SCOPES_API_PUBLIQUE_DISPONIBLES,
  scopeValide,
} from "./api-publique-scopes";

describe("scopes de l'API publique", () => {
  it("accepte un scope de la liste fermée", () => {
    expect(scopeValide("evenements:lecture")).toBe(true);
  });

  it("rejette un scope inconnu", () => {
    expect(scopeValide("utilisateurs:lecture")).toBe(false);
  });

  it("rejette une chaîne arbitraire", () => {
    expect(scopeValide("n'importe quoi")).toBe(false);
  });

  it("rejette une table valide avec un droit non exposé", () => {
    expect(scopeValide("contacts:ecriture")).toBe(false);
    expect(scopeValide("lieux:ecriture")).toBe(false);
    expect(scopeValide("evenements:suppression")).toBe(false);
  });

  it("rejette les formats malformés ou vides", () => {
    expect(scopeValide("")).toBe(false);
    expect(scopeValide("evenements:")).toBe(false);
    expect(scopeValide(":lecture")).toBe(false);
    expect(scopeValide("EVENEMENTS:lecture")).toBe(false);
  });

  it("expose exactement le périmètre v1 fermé (table:droit)", () => {
    expect([...SCOPES_API_PUBLIQUE_DISPONIBLES]).toEqual([
      "evenements:lecture",
      "evenements:ecriture",
      "lieux:lecture",
      "billets:lecture",
      "billets:ecriture",
      "contacts:lecture",
    ]);
  });
});
