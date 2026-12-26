import { describe, it, expect } from "vitest";
import { estViolationContrainteFk } from "./api";

describe("estViolationContrainteFk", () => {
  it("reconnaît le code Postgres 23503", () => {
    expect(estViolationContrainteFk({ code: "23503" })).toBe(true);
  });

  it("rejette un autre code d'erreur", () => {
    expect(estViolationContrainteFk({ code: "23505" })).toBe(false);
  });

  it("rejette une valeur sans code", () => {
    expect(estViolationContrainteFk(new Error("autre chose"))).toBe(false);
    expect(estViolationContrainteFk(null)).toBe(false);
    expect(estViolationContrainteFk(undefined)).toBe(false);
  });
});
