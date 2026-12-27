import { describe, it, expect } from "vitest";
import { scopeValide } from "./api-publique-scopes";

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
});
